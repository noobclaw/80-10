# Creator 3.8.8 loads Post*.cmake from cc_common_after_target.
set(bridge_dir "${CC_PROJECT_DIR}/OneLife")
set(manifest "${CC_PROJECT_DIR}/PrivacyInfo.xcprivacy")
target_sources(${CC_EXECUTABLE_NAME} PRIVATE
    "${bridge_dir}/OneLifeBridge.h"
    "${bridge_dir}/OneLifeBridge.mm"
    "${bridge_dir}/OneLifeStoreBridge.swift"
    "${bridge_dir}/OneLifeAdsBridge.swift"
    "${manifest}"
)
set_property(TARGET ${CC_EXECUTABLE_NAME} APPEND PROPERTY RESOURCE "${manifest}")
target_link_libraries(${CC_EXECUTABLE_NAME} "-framework StoreKit" "-ObjC")
set_target_properties(${CC_EXECUTABLE_NAME} PROPERTIES
    Swift_LANGUAGE_VERSION 5
    Swift_MODULE_NAME OneLife
    XCODE_ATTRIBUTE_PRODUCT_MODULE_NAME OneLife
    XCODE_ATTRIBUTE_SWIFT_OBJC_INTERFACE_HEADER_NAME "OneLife-Swift.h"
    XCODE_ATTRIBUTE_SWIFT_INSTALL_OBJC_HEADER YES
    XCODE_ATTRIBUTE_CLANG_ENABLE_MODULES YES
    XCODE_ATTRIBUTE_CLANG_ENABLE_OBJC_ARC NO
    XCODE_ATTRIBUTE_PRODUCT_BUNDLE_IDENTIFIER "${MACOSX_BUNDLE_GUI_IDENTIFIER}"
    XCODE_ATTRIBUTE_IPHONEOS_DEPLOYMENT_TARGET "15.0"
    XCODE_ATTRIBUTE_CODE_SIGN_STYLE Automatic
)

# Scope the optional manual provisioning profile to the app, never engine targets.
set_target_properties(${CC_EXECUTABLE_NAME} PROPERTIES
    XCODE_ATTRIBUTE_PROVISIONING_PROFILE_SPECIFIER "$(ONELIFE_PROFILE)"
)
