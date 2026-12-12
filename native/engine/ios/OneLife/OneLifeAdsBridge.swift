import Foundation
#if canImport(GoogleMobileAds)
import UIKit
import GoogleMobileAds
#if canImport(UserMessagingPlatform)
import UserMessagingPlatform
#endif
#endif

@MainActor
@objc(OneLifeAdsBridge)
public final class OneLifeAdsBridge: NSObject {
    @objc public static let shared = OneLifeAdsBridge()

    @objc public var available: Bool {
        #if canImport(GoogleMobileAds) && canImport(UserMessagingPlatform)
        return !unit.isEmpty && !(Bundle.main.object(forInfoDictionaryKey: "GADApplicationIdentifier")
            as? String ?? "").isEmpty
        #else
        return false
        #endif
    }

    @objc public var privacyRequired: Bool {
        #if canImport(GoogleMobileAds) && canImport(UserMessagingPlatform)
        return ConsentInformation.shared.privacyOptionsRequirementStatus == .required
        #else
        return false
        #endif
    }

    @objc public func showPrivacyOptions() {
        #if canImport(GoogleMobileAds) && canImport(UserMessagingPlatform)
        guard privacyRequired, completion == nil, let root = presenter else { return }
        Task { try? await ConsentForm.presentPrivacyOptionsForm(from: root) }
        #endif
    }

    @objc(request:reply:)
    public func request(_ input: [String: Any], reply: @escaping ([String: Any]) -> Void) {
        #if canImport(GoogleMobileAds) && canImport(UserMessagingPlatform)
        guard input["action"] as? String == "showRewarded", available,
              completion == nil, let root = presenter else {
            reply(["rewarded": false])
            return
        }
        let token = UUID()
        current = token
        completion = reply
        timeout = Task {
            try? await Task.sleep(nanoseconds: 175_000_000_000)
            if current == token { finish(false) }
        }
        Task {
            do {
                if !updated {
                    let error: Error? = await withCheckedContinuation { continuation in
                        ConsentInformation.shared.requestConsentInfoUpdate(with: RequestParameters()) {
                            continuation.resume(returning: $0)
                        }
                    }
                    if let error = error { throw error }
                    updated = true
                }
                guard current == token else { return }
                try await ConsentForm.loadAndPresentIfRequired(from: root)
                guard current == token else { return }
                guard ConsentInformation.shared.canRequestAds else { finish(false); return }
                if !started {
                    _ = await MobileAds.shared.start()
                    started = true
                    guard current == token else { return }
                }
                let request = Request()
                let extras = Extras()
                extras.additionalParameters = ["npa": "1"]
                request.register(extras)
                let ad = try await RewardedAd.load(with: unit, request: request)
                guard current == token else { return }
                guard presenter === root else { finish(false); return }
                showing = ad
                ad.fullScreenContentDelegate = self
                ad.present(from: root) { [weak self] in
                    guard let self = self, self.current == token else { return }
                    self.earned = true
                }
            } catch {
                if current == token { finish(false) }
            }
        }
        #else
        reply(["rewarded": false])
        #endif
    }

    #if canImport(GoogleMobileAds) && canImport(UserMessagingPlatform)
    private let unit = Bundle.main.object(forInfoDictionaryKey: "OneLifeRewardedUnitID") as? String ?? ""
    private var updated = false
    private var started = false
    private var current: UUID?
    private var showing: RewardedAd?
    private var earned = false
    private var timeout: Task<Void, Never>?
    private var completion: (([String: Any]) -> Void)?

    private var presenter: UIViewController? {
        guard UIApplication.shared.applicationState == .active,
              let root = UIApplication.shared.windows.first(where: { $0.isKeyWindow })?.rootViewController,
              root.presentedViewController == nil else { return nil }
        return root
    }

    private func finish(_ rewarded: Bool) {
        let reply = completion
        timeout?.cancel()
        timeout = nil
        current = nil
        showing?.fullScreenContentDelegate = nil
        showing = nil
        earned = false
        completion = nil
        reply?(["rewarded": rewarded])
    }
    #endif
}

#if canImport(GoogleMobileAds) && canImport(UserMessagingPlatform)
extension OneLifeAdsBridge: FullScreenContentDelegate {
    public func adDidDismissFullScreenContent(_ ad: FullScreenPresentingAd) {
        guard (ad as AnyObject) === showing else { return }
        finish(earned)
    }

    public func ad(_ ad: FullScreenPresentingAd, didFailToPresentFullScreenContentWithError error: Error) {
        guard (ad as AnyObject) === showing else { return }
        finish(false)
    }
}
#endif
