package com.cocos.game;

import android.app.Activity;
import android.os.Handler;
import android.os.Looper;

import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.ConsumeParams;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;
import com.cocos.lib.CocosHelper;
import com.cocos.lib.JsbBridgeWrapper;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Consumer;

import static com.android.billingclient.api.BillingClient.BillingResponseCode.*;
import static com.android.billingclient.api.BillingClient.ProductType.INAPP;

/** One client per activity. Billing state lives on the main thread, JSB replies on the game thread. */
final class PlayStoreBridge {
    private static final String PRO = "life_pro";
    private static final List<String> IDS = Arrays.asList(PRO, "tip_coffee", "tip_meal");
    private final Activity activity;
    private final BillingClient client;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final JsbBridgeWrapper bus = JsbBridgeWrapper.getInstance();
    private final List<Consumer<Boolean>> waiting = new ArrayList<>();
    private final Map<String, List<Consumer<Boolean>>> finishing = new HashMap<>();
    private final Set<String> consumed = new HashSet<>();
    private boolean connecting, ready;
    private volatile boolean closed;
    private String flowId, flowProduct;
    private int revision;

    private final JsbBridgeWrapper.OnScriptEventListener onReady = raw -> main.post(() -> {
        if (closed) return;
        ready = true;
        send("OneLife.ads", json("available", false, "privacyRequired", false));
        resume();
    });
    private final JsbBridgeWrapper.OnScriptEventListener onRequest = raw -> main.post(() -> {
        if (closed || raw == null) return;
        try { request(new JSONObject(raw)); }
        catch (JSONException ignored) { /* No usable request envelope. */ }
    });

    PlayStoreBridge(Activity activity) {
        this.activity = activity;
        client = BillingClient.newBuilder(activity)
                .setListener((result, rows) -> main.post(() -> updated(result, rows)))
                .enablePendingPurchases(PendingPurchasesParams.newBuilder()
                        .enableOneTimeProducts().build()).build();
        bus.addScriptEventListener("OneLife.ready", onReady);
        bus.addScriptEventListener("OneLife.request", onRequest);
    }

    void close() {
        closed = true;
        bus.removeScriptEventListener("OneLife.ready", onReady);
        bus.removeScriptEventListener("OneLife.request", onRequest);
        main.removeCallbacksAndMessages(null);
        waiting.clear();
        finishing.clear();
        client.endConnection();
    }

    private static JSONObject json(Object... fields) {
        JSONObject obj = new JSONObject();
        try {
            for (int i = 0; i < fields.length; i += 2) obj.put((String) fields[i], fields[i+1]);
        } catch (JSONException e) { throw new IllegalArgumentException(e); }
        return obj;
    }

    private void send(String event, JSONObject payload) {
        CocosHelper.runOnGameThread(() -> {
            if (!closed) bus.dispatchEventToScript(event, payload.toString());
        });
    }

    private void reply(String id, JSONObject payload) {
        if (id != null) send("OneLife.reply", json("id", id, "payload", payload));
    }

    private void result(String id, String product, String status) {
        reply(id, json("status", status, "productId", product, "verified", "success".equals(status)));
    }

    private void entitlement(boolean active) {
        send("OneLife.entitlement", json("productId", PRO, "verified", true, "active", active));
    }

    void resume() {
        if (ready && !closed) connect(ok -> { if (ok) sync(null); });
    }

    private void connect(Consumer<Boolean> task) {
        if (client.isReady()) {
            task.accept(true);
            return;
        }
        waiting.add(task);
        if (connecting) return;
        connecting = true;
        client.startConnection(new BillingClientStateListener() {
            public void onBillingSetupFinished(BillingResult result) {
                main.post(() -> connected(result.getResponseCode() == OK));
            }
            public void onBillingServiceDisconnected() {
                main.post(() -> connected(false)); // Next request or foreground will reconnect.
            }
        });
    }

    private void connected(boolean ok) {
        connecting = false;
        List<Consumer<Boolean>> tasks = new ArrayList<>(waiting);
        waiting.clear();
        if (!closed) for (Consumer<Boolean> task : tasks) task.accept(ok);
    }

    private void request(JSONObject envelope) {
        String id = envelope.optString("id");
        JSONObject payload = envelope.optJSONObject("payload");
        if (id.isEmpty()) return;
        if (!"store".equals(envelope.optString("channel")) || payload == null) {
            reply(id, json("available", false, "rewarded", false));
            return;
        }
        String action = payload.optString("action"), sku = payload.optString("productId");
        connect(ok -> {
            if (!ok) result(id, sku, "failed");
            else if ("products".equals(action)) details(id, null);
            else if ("restore".equals(action) && PRO.equals(sku)) sync(id);
            else if ("purchase".equals(action) && IDS.contains(sku) && flowId == null) {
                flowId = id;
                flowProduct = sku;
                main.postDelayed(() -> { if (id.equals(flowId)) finishFlow("failed"); }, 119000);
                details(id, sku);
            } else result(id, sku, "failed");
        });
    }

    // Requery before launch rather than retaining stale Play offers.
    private void details(String id, String sku) {
        List<QueryProductDetailsParams.Product> items = new ArrayList<>();
        for (String product : IDS) {
            if (sku == null || sku.equals(product)) items.add(QueryProductDetailsParams.Product
                    .newBuilder().setProductId(product).setProductType(INAPP).build());
        }
        client.queryProductDetailsAsync(QueryProductDetailsParams.newBuilder().setProductList(items).build(),
                (response, queryResult) -> main.post(() -> {
                    if (closed || (sku != null && !id.equals(flowId))) return;
                    JSONArray prices = new JSONArray();
                    // Billing 8 separates fetched and unavailable products. Only quote fetched offers.
                    List<ProductDetails> rows = response.getResponseCode() == OK
                            ? queryResult.getProductDetailsList() : Collections.emptyList();
                    for (ProductDetails row : rows) {
                        String product = row.getProductId();
                        ProductDetails.OneTimePurchaseOfferDetails offer = row.getOneTimePurchaseOfferDetails();
                        if (!IDS.contains(product) || offer == null) continue;
                        if (product.equals(sku)) {
                            BillingFlowParams.ProductDetailsParams.Builder item = BillingFlowParams.ProductDetailsParams
                                    .newBuilder().setProductDetails(row);
                            String token = offer.getOfferToken();
                            if (token != null && !token.isEmpty()) item.setOfferToken(token);
                            BillingFlowParams params = BillingFlowParams.newBuilder()
                                    .setProductDetailsParamsList(Collections.singletonList(item.build())).build();
                            int code = client.launchBillingFlow(activity, params).getResponseCode();
                            if (code != OK) failFlow(code);
                            return;
                        }
                        prices.put(json("id", product, "displayPrice", offer.getFormattedPrice()));
                    }
                    if (sku == null) reply(id, json("products", prices));
                    else finishFlow("failed");
                }));
    }

    private void finishFlow(String status) {
        result(flowId, flowProduct, status);
        flowId = flowProduct = null;
    }

    private void failFlow(int code) {
        if (code == ITEM_ALREADY_OWNED && PRO.equals(flowProduct)) {
            String id = flowId;
            flowId = flowProduct = null;
            sync(id);
        } else {
            finishFlow(code == USER_CANCELED ? "cancelled" : "failed");
            if (code == ITEM_ALREADY_OWNED) resume();
        }
    }

    private String product(Purchase p) {
        if (!activity.getPackageName().equals(p.getPackageName()) || p.getProducts().size() != 1
                || p.getPurchaseToken().isEmpty()) return null;
        String sku = p.getProducts().get(0);
        return IDS.contains(sku) ? sku : null;
    }

    private void updated(BillingResult response, List<Purchase> rows) {
        if (closed) return;
        if (response.getResponseCode() != OK || rows == null) {
            failFlow(response.getResponseCode());
            return;
        }
        for (Purchase p : rows) {
            String sku = product(p);
            if (sku == null) continue;
            String id = sku.equals(flowProduct) ? flowId : null;
            if (id != null) flowId = flowProduct = null;
            if (p.getPurchaseState() != Purchase.PurchaseState.PURCHASED) {
                result(id, sku, p.getPurchaseState() == Purchase.PurchaseState.PENDING ? "pending" : "failed");
                continue;
            }
            if (PRO.equals(sku)) revision++;
            settle(p, sku, ok -> {
                if (ok && PRO.equals(sku)) {
                    revision++;
                    entitlement(true);
                }
                result(id, sku, ok ? "success" : "failed");
            });
        }
    }

    // Only a successful ownership query can revoke Pro. Never downgrade on a transport error.
    private void sync(String id) {
        int snapshot = revision;
        client.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(INAPP).build(),
                (response, rows) -> main.post(() -> {
                    if (closed) return;
                    if (response.getResponseCode() != OK || snapshot != revision) {
                        result(id, PRO, "failed");
                        return;
                    }
                    Purchase owned = null;
                    boolean pending = false;
                    for (Purchase p : rows) {
                        String sku = product(p);
                        if (sku == null) continue;
                        if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                            if (PRO.equals(sku)) owned = p;
                            else settle(p, sku, ok -> {}); // Retry interrupted tips, never grant Pro.
                        } else if (PRO.equals(sku) && p.getPurchaseState() == Purchase.PurchaseState.PENDING) {
                            pending = true;
                        }
                    }
                    if (owned == null) {
                        entitlement(false);
                        result(id, PRO, pending ? "pending" : "empty");
                    } else {
                        settle(owned, PRO, ok -> {
                            if (ok && snapshot == revision) entitlement(true);
                            result(id, PRO, ok && snapshot == revision ? "success" : "failed");
                        });
                    }
                }));
    }

    // Foreground queries and the purchase listener can report the same token concurrently.
    private void settle(Purchase p, String sku, Consumer<Boolean> done) {
        String token = p.getPurchaseToken();
        boolean pro = PRO.equals(sku);
        if (pro ? p.isAcknowledged() : consumed.contains(token)) {
            done.accept(true);
            return;
        }
        if (finishing.containsKey(token)) {
            finishing.get(token).add(done);
            return;
        }
        finishing.put(token, new ArrayList<>(Collections.singletonList(done)));
        Consumer<Boolean> complete = ok -> main.post(() -> {
            List<Consumer<Boolean>> callbacks = finishing.remove(token);
            if (closed || callbacks == null) return;
            if (ok && !pro) consumed.add(token);
            for (Consumer<Boolean> callback : callbacks) callback.accept(ok);
        });
        if (pro) {
            client.acknowledgePurchase(AcknowledgePurchaseParams.newBuilder().setPurchaseToken(token).build(),
                    response -> complete.accept(response.getResponseCode() == OK));
        } else {
            client.consumeAsync(ConsumeParams.newBuilder().setPurchaseToken(token).build(),
                    (response, returned) -> complete.accept(response.getResponseCode() == OK && token.equals(returned)));
        }
    }
}
