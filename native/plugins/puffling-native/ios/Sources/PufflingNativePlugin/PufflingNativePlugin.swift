import Foundation
import Capacitor
import WidgetKit

/// Shares the active pet with the Home Screen widget through an App Group.
/// The widget extension (native/ios-widget) reads the same group. iPhones can't show a wandering pet,
/// so those calls just report "not supported".
@objc(PufflingNativePlugin)
public class PufflingNativePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "PufflingNativePlugin"
    public let jsName = "PufflingNative"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "setPet", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "info", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setWander", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openOverlaySettings", returnType: CAPPluginReturnPromise)
    ]
    static let group = "group.com.zibblezabble.puffling"

    @objc func setPet(_ call: CAPPluginCall) {
        guard let defaults = UserDefaults(suiteName: PufflingNativePlugin.group) else {
            call.resolve(["widget": false]); return
        }
        defaults.set(call.getString("name") ?? "", forKey: "name")
        defaults.set(call.getString("line") ?? "", forKey: "line")
        defaults.set(call.getDouble("hungryAt") ?? 0, forKey: "hungryAt")
        defaults.set(call.getDouble("boredAt") ?? 0, forKey: "boredAt")
        if let b64 = call.getString("idle"), let data = Data(base64Encoded: b64),
           let dir = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: PufflingNativePlugin.group) {
            try? data.write(to: dir.appendingPathComponent("pet.png"))
        }
        if #available(iOS 14.0, *) { WidgetCenter.shared.reloadAllTimelines() }
        call.resolve(["widget": true])
    }

    @objc func info(_ call: CAPPluginCall) {
        call.resolve(["platform": "ios", "wander": false, "overlayAllowed": false])
    }

    @objc func setWander(_ call: CAPPluginCall) { call.resolve(["ok": false]) }
    @objc func openOverlaySettings(_ call: CAPPluginCall) { call.resolve() }
}
