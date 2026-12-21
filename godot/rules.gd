extends RefCounted

const SOURCE = "res://rules.txt"
const FILE = "user://voyage.json"
const DEV_SOURCE = "res://rules-dev.txt"
const DEV_FILE = "user://developer-voyage.json"

func dev() -> bool: return OS.has_feature("night_developer")
func file_path() -> String: return DEV_FILE if dev() else FILE
const NODE_HOST = """
const rl=require('readline').createInterface({input:process.stdin})
let respond
rl.on('line',line=>{
  if (!respond) respond = new Function(JSON.parse(line)+'\\nreturn respond')()
  else console.log(respond(line))
})
"""
var worker = {}
var browser
var testing = false

func start() -> bool:
	var code = FileAccess.get_file_as_string(DEV_SOURCE if dev() else SOURCE)
	if OS.has_feature("web"):
		JavaScriptBridge.eval("window.nightSession = (function(){\n"+code+"\nreturn respond})()",true)
		browser = JavaScriptBridge.get_interface("window")
		return true
	var exe = OS.get_executable_path().get_base_dir().path_join("night-rules")
	var args = []
	if not FileAccess.file_exists(exe):
		exe = "node"
		for candidate in ["/opt/homebrew/bin/node","/usr/local/bin/node","/usr/bin/node"]:
			if FileAccess.file_exists(candidate):
				exe = candidate
				break
		args = ["-e",NODE_HOST]
	worker = OS.execute_with_pipe(exe,args,true)
	if worker.is_empty(): return false
	worker.stdio.store_line(JSON.stringify(code))
	worker.stdio.flush()
	return true

func request(op, args = []) -> Dictionary:
	var line = JSON.stringify({"op":op, "args":args})
	var answer
	if browser:
		answer = browser.nightSession(line)
	else:
		worker.stdio.store_line(line)
		worker.stdio.flush()
		answer = worker.stdio.get_line()
	var result = JSON.parse_string(answer)
	if not result is Dictionary: return {"error":"航海日志无法读取"}
	if result.get("save") and not testing:
		var f = FileAccess.open(file_path()+".tmp",FileAccess.WRITE)
		if f:
			f.store_string(result.save)
			f.close()
		if not f or DirAccess.rename_absolute(file_path()+".tmp",file_path()) != OK:
			result.warning = "存档写入失败"
	result.erase("save")
	return result

func begin(practice = false):
	if practice and not dev(): return {"error":"计分演示仅在开发者版可用"}
	var raw = ""
	if not testing and not practice and FileAccess.file_exists(file_path()):
		raw = FileAccess.get_file_as_string(file_path())
	return request("init",[raw,practice])

func stop():
	if not worker.is_empty():
		worker.stdio.close()
		worker.stderr.close()
		worker.clear()
