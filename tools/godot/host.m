// A private, line-oriented rules worker for the macOS app. No external JS runtime.
#import <Foundation/Foundation.h>
#import <JavaScriptCore/JavaScriptCore.h>
#include <stdio.h>
int main(void) {
    @autoreleasepool {
        JSContext *ctx = [JSContext new];
        ctx.exceptionHandler = ^(JSContext *c, JSValue *exception) {
            fprintf(stderr,"%s\n",exception.toString.UTF8String);
        };
        size_t size=0;
        char *line=NULL;
        if (getline(&line,&size,stdin)<0) return 1;
        NSString *code = [NSJSONSerialization JSONObjectWithData:
            [NSData dataWithBytes:line length:strlen(line)] options:NSJSONReadingFragmentsAllowed error:nil];
        if (![code isKindOfClass:NSString.class]) return 2;
        JSValue *respond = [ctx evaluateScript:[code stringByAppendingString:@"\n;respond"]];
        if (!respond.isObject) return 3;
        while (getline(&line,&size,stdin)>0) {
            @autoreleasepool {
                JSValue *out=[respond callWithArguments:@[[NSString stringWithUTF8String:line]]];
                if (!out.isString) return 4;
                puts(out.toString.UTF8String);
                fflush(stdout);
            }
        }
        free(line);
    }
    return 0;
}
