#import "OneLifeBridge.h"
#import "OneLife-Swift.h"
#import "platform/apple/JsbBridgeWrapper.h"

// Creator 3.8.8 runs the iOS game loop on the main thread. Queue even
// synchronous failures so a JS -> ObjC call never recursively enters JS.
static BOOL running = NO;
static void sendToGame(NSString *event, NSDictionary *message) {
    dispatch_async(dispatch_get_main_queue(), ^{
        if (!running || ![NSJSONSerialization isValidJSONObject:message]) return;
        NSData *data = [NSJSONSerialization dataWithJSONObject:message options:0 error:nil];
        NSString *json = [[[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding] autorelease];
        if (json) [[JsbBridgeWrapper sharedInstance] dispatchEventToScript:event arg:json];
    });
}

static void sendCapabilities() {
    OneLifeAdsBridge *ads = [OneLifeAdsBridge shared];
    sendToGame(@"OneLife.ads", @{@"available": @(ads.available), @"privacyRequired": @(ads.privacyRequired)});
}

static void handleRequest(NSString *raw) {
    NSData *data = [raw dataUsingEncoding:NSUTF8StringEncoding];
    if (!data) return;
    NSDictionary *msg = [NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    if (![msg isKindOfClass:NSDictionary.class] || ![msg[@"id"] isKindOfClass:NSString.class]) return;
    NSString *requestId = msg[@"id"];
    NSDictionary *input = msg[@"payload"];
    void (^reply)(NSDictionary *) = ^(NSDictionary *payload) {
        sendToGame(@"OneLife.reply", @{@"id": requestId, @"payload": payload});
    };
    if (![input isKindOfClass:NSDictionary.class]) {
        reply(@{@"status": @"failed"});
    } else if ([@"store" isEqual:msg[@"channel"]]) {
        [[OneLifeStoreBridge shared] request:input reply:reply];
    } else if ([@"ads" isEqual:msg[@"channel"]]) {
        [[OneLifeAdsBridge shared] request:input reply:^(NSDictionary *result) {
            sendCapabilities();
            reply(result);
        }];
    } else {
        reply(@{@"status": @"failed"});
    }
}

@implementation OneLifeBridge
+ (void)install {
    if (running) return;
    running = YES;
    [[OneLifeStoreBridge shared] start];
    JsbBridgeWrapper *wrapper = [JsbBridgeWrapper sharedInstance];
    // Use noncapturing (global) blocks for Creator's non-ARC listener API.
    [wrapper addScriptEventListener:@"OneLife.ready" listener:^(NSString *arg) {
        sendCapabilities();
        [[OneLifeStoreBridge shared] observe:^(NSDictionary *entitlement) {
            sendToGame(@"OneLife.entitlement", entitlement);
        }];
    }];
    [wrapper addScriptEventListener:@"OneLife.request" listener:^(NSString *raw) {
        handleRequest(raw);
    }];
    [wrapper addScriptEventListener:@"OneLife.privacy" listener:^(NSString *arg) {
        [[OneLifeAdsBridge shared] showPrivacyOptions];
    }];
}

+ (void)shutdown {
    running = NO;
    for (NSString *event in @[@"OneLife.ready", @"OneLife.request", @"OneLife.privacy"]) {
        [[JsbBridgeWrapper sharedInstance] removeAllListenersForEvent:event];
    }
}
@end
