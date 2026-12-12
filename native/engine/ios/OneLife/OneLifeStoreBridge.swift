import Foundation
import StoreKit

@MainActor
@objc(OneLifeStoreBridge)
public final class OneLifeStoreBridge: NSObject {
    @objc public static let shared = OneLifeStoreBridge()
    private let pro = "life_pro"
    private let types: [String: Product.ProductType] = [
        "life_pro": .nonConsumable, "tip_coffee": .consumable, "tip_meal": .consumable
    ]
    private var listener: Task<Void, Never>?
    private var publish: (([String: Any]) -> Void)?
    private var revision = 0
    private var busy = false

    // Start listening at launch. Only publish after JS has registered its handlers.
    @objc public func start() {
        guard listener == nil else { return }
        listener = Task {
            for await update in Transaction.updates {
                guard case .verified(let transaction) = update,
                      types[transaction.productID] == transaction.productType else { continue }
                if transaction.productID == pro {
                    if transaction.revocationDate != nil {
                        announce(false)
                    }
                    _ = await refresh()
                }
                // Tips have no in-game fulfillment, including delayed approvals.
                await transaction.finish()
            }
        }
    }

    @objc public func observe(_ callback: @escaping ([String: Any]) -> Void) {
        publish = callback
        Task { _ = await refresh() }
    }

    private func announce(_ active: Bool) {
        revision += 1
        publish?(["productId": pro, "verified": true, "active": active])
    }

    private func valid(_ transaction: Transaction) -> Bool {
        types[transaction.productID] == transaction.productType &&
        transaction.revocationDate == nil && !transaction.isUpgraded &&
        (transaction.expirationDate.map { $0 > Date() } ?? true)
    }

    // Ignore a stale snapshot if a newer update arrived across an await.
    private func refresh() async -> String {
        revision += 1
        let snapshot = revision
        var active = false
        var invalid = false
        for await entry in Transaction.currentEntitlements {
            switch entry {
            case .verified(let t) where t.productID == pro:
                active = valid(t)
            case .unverified(let t, _) where t.productID == pro:
                invalid = true
            default: continue
            }
        }
        guard revision == snapshot else { return "failed" }
        announce(active)
        return active ? "success" : (invalid ? "failed" : "empty")
    }

    @objc(request:reply:)
    public func request(_ input: [String: Any], reply: @escaping ([String: Any]) -> Void) {
        Task {
            do { reply(try await handle(input)) }
            catch StoreKitError.userCancelled { reply(["status": "cancelled"]) }
            catch { reply(["status": "failed"]) }
        }
    }

    private func handle(_ input: [String: Any]) async throws -> [String: Any] {
        let failed = ["status": "failed"]
        guard let action = input["action"] as? String else { return failed }
        if action == "products" {
            guard let ids = input["productIds"] as? [String] else { return failed }
            let items = try await Product.products(for: ids.filter { types[$0] != nil })
            return ["products": items.filter { types[$0.id] == $0.type }.map {
                ["id": $0.id, "displayPrice": $0.displayPrice]
            }]
        }

        guard !busy, let id = input["productId"] as? String, let type = types[id] else { return failed }
        busy = true
        defer { busy = false }
        let success: [String: Any] = ["status": "success", "verified": true, "productId": id]
        if action == "restore", id == pro {
            try await AppStore.sync()
            let status = await refresh()
            return status == "success" ? success : ["status": status]
        }
        guard action == "purchase", let item = try await Product.products(for: [id]).first,
              item.id == id, item.type == type else { return failed }
        switch try await item.purchase() {
        case .success(.verified(let transaction)):
            guard transaction.productID == id, valid(transaction) else { return failed }
            if id == pro { announce(true) }
            await transaction.finish()
            // A refund or account change may have arrived during finish().
            if id == pro, await refresh() != "success" { return failed }
            return success
        case .userCancelled: return ["status": "cancelled"]
        case .pending: return ["status": "pending"]
        default: return failed
        }
    }
}
