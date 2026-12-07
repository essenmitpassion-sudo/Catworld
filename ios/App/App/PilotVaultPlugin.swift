import Capacitor
import Foundation
import Security

@objc(PilotVaultPlugin)
public final class PilotVaultPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "PilotVaultPlugin"
    public let jsName = "PilotVault"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "read", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "write", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clear", returnType: CAPPluginReturnPromise)
    ]

    private let maxBytes = 8192
    private let fixture = Bundle.main.object(forInfoDictionaryKey: "UDIUseFixtureVault") as? Bool == true

    private var installMarker: String {
        fixture ? "udi.fixture.vault.initialized.v1" : "udi.pilot.vault.initialized.v1"
    }

    private var item: [String: Any] {
        [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: fixture ? "stream.soundweave.udi.fixture" : "stream.soundweave.udi.pilot",
            kSecAttrAccount as String: "session.v1",
            kSecAttrSynchronizable as String: false
        ]
    }

    private func acceptsProfile(_ call: CAPPluginCall) -> Bool {
        guard call.getBool("fixture", false) == fixture else {
            call.reject("Pilot vault profile mismatch")
            return false
        }
        return true
    }

    @objc public func read(_ call: CAPPluginCall) {
        guard acceptsProfile(call) else { return }
        // A fresh app installation must not inherit a Keychain item left by an uninstall.
        guard UserDefaults.standard.bool(forKey: installMarker) else {
            clear(call)
            return
        }
        var query = item
        query[kSecReturnData as String] = true
        query[kSecMatchLimit as String] = kSecMatchLimitOne
        var value: CFTypeRef?
        let status = SecItemCopyMatching(query as CFDictionary, &value)
        if status == errSecItemNotFound {
            call.resolve()
        } else if status == errSecSuccess, let data = value as? Data, data.count <= maxBytes,
                  let text = String(data: data, encoding: .utf8) {
            call.resolve(["value": text])
        } else {
            call.reject("Pilot session storage unavailable")
        }
    }

    @objc public func write(_ call: CAPPluginCall) {
        guard acceptsProfile(call) else { return }
        guard let data = call.getString("value")?.data(using: .utf8), !data.isEmpty, data.count <= maxBytes else {
            call.reject("Invalid pilot session size")
            return
        }
        let value = [kSecValueData as String: data]
        var status = SecItemUpdate(item as CFDictionary, value as CFDictionary)
        if status == errSecItemNotFound {
            var newItem = item
            newItem[kSecValueData as String] = data
            newItem[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
            status = SecItemAdd(newItem as CFDictionary, nil)
        }
        #if targetEnvironment(simulator)
        if fixture {
            NSLog("UDI fixture vault write OSStatus: %d", status)
        }
        #endif
        guard status == errSecSuccess else {
            call.reject("Pilot session could not be stored")
            return
        }
        UserDefaults.standard.set(true, forKey: installMarker)
        call.resolve()
    }

    @objc public func clear(_ call: CAPPluginCall) {
        guard acceptsProfile(call) else { return }
        let status = SecItemDelete(item as CFDictionary)
        guard status == errSecSuccess || status == errSecItemNotFound else {
            call.reject("Pilot session could not be cleared")
            return
        }
        UserDefaults.standard.removeObject(forKey: installMarker)
        call.resolve()
    }
}
