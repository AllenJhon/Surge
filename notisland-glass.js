// Notisland: notifications in the Dynamic Island, drawn by the island's own elements.
//
//  * -[SBNotificationBannerDestination presentableWillAppearAsBanner:] says a banner is coming: its request gives the
//    app, the title and the message. The banner stays alive but hidden (alpha 0, no shadow, no background).
//  * An element is made as SpringBoard makes its own alerts (SBAlertProvidedContentElement with an
//    SBUISystemApertureContentProvider: the picture leading, the name trailing, title and message when large),
//    registered with the island's coordinator and opened large through its host's layout mode preference.
//  * Once the element shows it, the hidden banner is let go: SpringBoard's next banner comes at once.
//  * A tap on the element runs the banner's own action (else opens its app).
// Every step is logged with "[Notisland]".
const VERSION = "1.0-glass1";

const NATIVE_ID = "com.yangjiii.island.native";
const CLIENT_ID = "com.yangjiii.island";
const DISMISS_TIMER = "SBBannerRevocationReasonBannerDestinationDismissTimer";
const SEMIBOLD = 0.3;                      // UIFontWeightSemibold

// ---------------------------------------------------------------- messages
const FAIL = {};
function T(o, sel, ...a) {                 // FAIL when the object is missing or has no such method
    if (!o) return FAIL;
    try { const r = o.call(sel, ...a); return r === undefined ? null : r; } catch (e) { return FAIL; }
}
function Q(o, sel, ...a) { const r = T(o, sel, ...a); return r === FAIL ? null : r; }
function M(o, sel, ...a) {                 // as Q, the failure logged
    if (!o) return null;
    try { const r = o.call(sel, ...a); return r === undefined ? null : r; } catch (e) { say(`${sel}: ${e}`); return null; }
}
function has(o, sel) { return Q(o, "respondsToSelector:", sel) === true; }
function same(a, b) { return !!a && !!b && (a === b || Q(a, "isEqual:", b) === true); }
function str(v) { if (v == null) return null; if (typeof v === "string") return v || null; try { return String(v) || null; } catch (e) { return null; } }
function cname(o) { if (!o) return "nil"; try { return String(o.call("class")); } catch (e) { return "?"; } }
function list(a) {
    if (!a) return [];
    if (Array.isArray(a)) return a;
    const n = Q(a, "count") || 0, out = [];
    for (let i = 0; i < n; i++) out.push(Q(a, "objectAtIndex:", i));
    return out;
}
function say(...a) { log("[Notisland]", ...a); }
const now = () => Date.now() / 1000;
const f1 = x => Number(x).toFixed(1), f2 = x => Number(x).toFixed(2), f0 = x => Number(x).toFixed(0);
function cut(s, n) {                       // at most n characters, never an emoji cut in two
    if (!s) return "";
    let parts;
    try { parts = Array.from(new Intl.Segmenter().segment(s), x => x.segment); } catch (e) { parts = Array.from(s); }
    return parts.length <= n ? s : parts.slice(0, n).join("");
}

const C = {};
function K(name) { if (!(name in C)) C[name] = cls(name); return C[name]; }
function alloc(name) { const k = K(name); if (!k) say(`no class ${name}`); return k ? M(k, "alloc") : null; }
function white() { return Q(K("UIColor"), "whiteColor"); }
function rgb(r, g, b, a) { return Q(K("UIColor"), "colorWithRed:green:blue:alpha:", r, g, b, a); }
function grey() { return Q(white(), "colorWithAlphaComponent:", 0.5); }
function font(size, bold) { return bold ? Q(K("UIFont"), "systemFontOfSize:weight:", size, SEMIBOLD) : Q(K("UIFont"), "systemFontOfSize:", size); }
function app() { return Q(K("UIApplication"), "sharedApplication"); }

// ---------------------------------------------------------------- settings
const DEF = { nativeBig: true, hold: 4, natTitle: 14, natBody: 13, natIcon: 20, natIconBig: 30,
              natTitleColor: "", natBodyColor: "", natNameColor: "", nowText: "now", test: false,
              glass: true, glassOpacity: 60, glassStyle: "清透" };
const cfg = {};
function P(k) { const v = pref(k); return v === undefined || v === null ? DEF[k] : v; }
function num(k, lo, hi) { const v = Number(P(k)); return Math.max(lo, Math.min(hi, isFinite(v) ? v : DEF[k])); }
// "#RRGGBB" / "#RRGGBBAA", alpha at least 0.15; null: not set or not a colour
function hexColor(s) {
    if (typeof s !== "string") return null;
    let h = s.trim();
    if (h.startsWith("#")) h = h.slice(1);
    if (!/^[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(h)) return null;
    const x = parseInt(h.slice(0, 6), 16), a = h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1;
    return rgb(((x >> 16) & 255) / 255, ((x >> 8) & 255) / 255, (x & 255) / 255, Math.max(0.15, a));
}
function loadSettings() {
    cfg.big = !!P("nativeBig");
    cfg.hold = num("hold", 2, 10);
    cfg.titleSz = num("natTitle", 12, 20);
    cfg.bodySz = num("natBody", 11, 18);
    cfg.szS = num("natIcon", 16, 32);
    cfg.szB = num("natIconBig", 24, 56);
    cfg.titleC = hexColor(P("natTitleColor")) || white();
    cfg.bodyC = hexColor(P("natBodyColor")) || Q(white(), "colorWithAlphaComponent:", 0.7);
    cfg.nameC = hexColor(P("natNameColor"));
    cfg.nowText = String(P("nowText") || "").trim() || DEF.nowText;
    cfg.glass = P("glass") !== false;
    cfg.glassOpacity = num("glassOpacity", 10, 100);
    cfg.glassStyle = P("glassStyle") === "常规" ? "常规" : "清透";
    say(`settings:${cfg.big ? " opens large," : ""} hold ${cfg.hold} s, title ${cfg.titleSz}, message ${cfg.bodySz}, ` +
        `picture ${cfg.szS} / ${cfg.szB}, name colour ${cfg.nameC ? "fixed" : "the icon's"}`);
}
const scale = device.scale || 3;

// ---------------------------------------------------------------- the island (is a live activity open large?)
let islandView = null, islandBig = false, islandTold = "";
function findIsland() {
    if (islandView) {
        if (Q(islandView, "window")) return true;
        say("island view left its window, looking again");
        islandView = null;
    }
    const t0 = now();
    for (const n of ["SBSystemApertureContainerView", "SAUIElementView"]) {
        let vs = [];
        try { vs = list(views(n)); } catch (e) {}
        for (const v of vs) {
            const w = Q(v, "window");
            if (!w || !cname(w).includes("Aperture")) continue;
            islandView = v;
            say(`found ${n} in ${cname(w)} (${f0((now() - t0) * 1000)} ms)`);
            return true;
        }
    }
    say(`no island view (${f0((now() - t0) * 1000)} ms)`);
    return false;
}
function islandRect() {
    let r = null;
    if (findIsland()) r = Q(islandView, "convertRect:toView:", Q(islandView, "bounds"), null);
    if (!Array.isArray(r)) r = [0, 0, 0, 0];
    let kind;
    if (r[2] < 60 || r[3] < 28) { kind = "empty"; islandBig = false; }
    else if (r[3] > 44) { kind = "expanded"; islandBig = true; }
    else if (r[2] > 140) { kind = "compact"; islandBig = false; }
    else { kind = "idle"; islandBig = false; }
    if (kind !== islandTold) { islandTold = kind; say(`island is ${kind}: ${r.map(f0).join(",")}`); }
}

// ---------------------------------------------------------------- banners (records)
// One record per banner on screen: p (presentable), dest, view (hidden), pv, look (platter), icon, shadow / bg (what
// the platter had), bid, t0, restored, released.
let recs = [];
let owner = null;                          // the presentable the element shows (null: test or none)
let iconSrc = null;                        // its NCBadgedIconView (null: the app icon)
let hasDidDisappear = false;
let releasedAt = 0;

function recFor(p) { if (!p) return null; for (const r of recs) if (same(r.p, p)) return r; return null; }
function isOwner(p) { return same(owner, p); }

function findIn(v, k, d = 0) {
    if (!v || !k || d > 8) return null;
    if (Q(v, "isKindOfClass:", k) === true) return v;
    for (const s of list(Q(v, "subviews"))) { const f = findIn(s, k, d + 1); if (f) return f; }
    return null;
}

// the name's colour in the small element: SpringBoard's own dominant colour of the icon, made readable on black
const accentCache = {};
function accentFor(bid, root) {
    if (!bid) return white();
    let c = accentCache[bid];
    if (!c && root) {
        const iv = findIn(root, K("NCBadgedIconView"));
        const d = str(Q(Q(iv, "dominantColor"), "description")) || "";
        // "UIExtendedSRGBColorSpace 0.2 0.4 0.6 1" / "UIExtendedGrayColorSpace 0.5 1"
        const nums = d.split(" ").filter(w => /^-?\d*\.?\d+(e-?\d+)?$/i.test(w)).map(Number);
        let r = 0, g = 0, b = 0, ok = true;
        if (nums.length >= 3 && d.includes("RGB")) [r, g, b] = nums;
        else if (nums.length >= 1 && d.includes("Gray")) r = g = b = nums[0];
        else ok = false;
        if (ok) {                          // not ok: the icon is not drawn yet, asked again next time
            [r, g, b] = [r, g, b].map(x => Math.max(0, Math.min(1, x)));
            const mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx > 0 ? (mx - mn) / mx : 0;
            if (sat >= 0.15) {
                if (mx < 0.75) { const k = 0.8 / Math.max(mx, 0.05); [r, g, b] = [r, g, b].map(x => Math.min(1, x * k)); }
                c = [r, g, b];
            } else c = [];
            accentCache[bid] = c;
        }
    }
    return c && c.length === 3 ? rgb(c[0], c[1], c[2], 1) : white();
}

// ---------------------------------------------------------------- the system banner
function controllerOf(p) { return Q(p, "notificationViewController") || Q(p, "viewController") || p; }
function viewOf(vc) { const v = Q(vc, "viewIfLoaded"); return v || (has(vc, "viewIfLoaded") ? Q(vc, "view") : null); }

function stockHide(r) {                    // alpha 0, its shadow and background away (an alpha alone leaves the blur)
    Q(r.view, "setAlpha:", 0);
    if (r.pv) Q(r.pv, "setAlpha:", 0);
    if (r.look) {
        if (has(r.look, "setHasShadow:")) { if (r.shadow === undefined) r.shadow = Q(r.look, "hasShadow"); Q(r.look, "setHasShadow:", false); }
        if (has(r.look, "setBackgroundHidden:")) { if (r.bg === undefined) r.bg = Q(r.look, "isBackgroundHidden"); Q(r.look, "setBackgroundHidden:", true); }
    }
}
function stockRestore(r, why) {
    if (!r || r.restored) return;
    r.restored = true;
    Q(r.view, "setAlpha:", 1);
    if (r.pv) Q(r.pv, "setAlpha:", 1);
    if (r.look && r.shadow != null) Q(r.look, "setHasShadow:", !!r.shadow);
    if (r.look && r.bg != null) Q(r.look, "setBackgroundHidden:", !!r.bg);
    say(`banner ${r.bid || "-"} back to normal (${why})`);
}
function dropRec(r) { recs = recs.filter(x => x !== r); }

function dismissOwnerBanner() {
    const r = recFor(owner), dest = r && r.dest;
    if (!has(dest, "_dismissPresentedBannerAnimated:reason:forceIfSticky:")) { say("cannot dismiss the banner (no method)"); return; }
    const cur = Q(dest, "presentedPresentable");
    if (cur && !same(cur, owner)) { say("banner is not the shown one: not dismissed"); return; }
    if (T(dest, "_dismissPresentedBannerAnimated:reason:forceIfSticky:", true, DISMISS_TIMER, false) !== FAIL) say("banner let go");
}

// does SpringBoard give the banner its alpha back (its own transition)? Hidden again at once
const WATCH_AT = [0.05, 0.15, 0.35, 0.7, 1.2];
function stockWatch(r, n) {
    if (r.restored || !recs.includes(r)) return;
    const t = now() - r.t0;
    for (const k of ["view", "pv"]) {
        const v = r[k];
        if (!v) continue;
        const al = Q(v, "alpha");
        if (typeof al === "number" && al > 0.01) {
            Q(v, "setAlpha:", 0);
            say(`banner ${r.bid || "-"}: ${k} had alpha ${f2(al)} again at ${f2(t)} s: hidden again`);
        }
    }
    if (n + 1 < WATCH_AT.length) after(WATCH_AT[n + 1] - WATCH_AT[n], () => stockWatch(r, n + 1));
}

// after the hook: the request, the platter, the colour, the island; then the element
function bannerRead(r, vc, land, hookMs) {
    const t0 = now(), p = r.p, view = r.view;
    let req = Q(p, "notificationRequest") || Q(vc, "notificationRequest");
    const content = Q(req, "content");
    const bid = str(Q(req, "sectionIdentifier"));
    const appName = str(Q(content, "header")), title = str(Q(content, "title")), sub = str(Q(content, "subtitle"));
    let msg = str(Q(content, "message"));
    if (sub) msg = msg ? `${sub} · ${msg}` : sub;
    if (bid) r.bid = bid;
    islandRect();
    // a live activity open large: the banner stays as the system draws it (not our own element, nor the one just gone)
    const big = islandBig && !nat.assert && natGoneAgo() > 1.5;
    if (view && !land && !big) {
        r.look = findIn(view, K("NCNotificationShortLookView")) || findIn(view, K("PLPlatterView"));
        r.icon = findIn(view, K("NCBadgedIconView"));
        stockHide(r);
    }
    const accent = land || big ? null : (cfg.nameC || accentFor(bid, view));
    say(`banner ${bid || "-"}: title ${title ? title.length : 0}, message ${msg ? msg.length : 0} chars, ` +
        `${land ? "landscape: kept, " : ""}hidden in the hook ${f0(hookMs)} ms, read ${f0((now() - t0) * 1000)} ms`);
    if (big) { say(`banner ${bid || "-"}: a live activity is open, the stock banner is kept`); stockRestore(r, "live activity"); return; }
    if (land || !view) return;
    recs.push(r);
    stockWatch(r, 0);
    let name = title || appName;
    if (!name && bid) name = str(Q(Q(Q(K("SBApplicationController"), "sharedInstance"), "applicationWithBundleIdentifier:", bid), "displayName"));
    if (releasedAt > 0) { say(`banner ${bid || "-"} came ${f2(now() - releasedAt)} s after the last was let go`); releasedAt = 0; }
    owner = p;
    iconSrc = r.icon || null;
    natNotify(p, name, bid, msg || (title ? appName : null), accent);
    after(1.2, () => natRelease(p, "1.2 s"));
}

// in the hook (SpringBoard waits for it): only what hides the banner. Everything else after it
function bannerWillAppear(dest, p) {
    const t0 = now(), vc = controllerOf(p), view = viewOf(vc), pv = viewOf(p);
    let land = false;
    if (view) {
        const b = Q(Q(view, "window"), "bounds");
        land = Array.isArray(b) && b[2] > b[3];
        if (!land) { Q(view, "setAlpha:", 0); if (pv && !same(pv, view)) Q(pv, "setAlpha:", 0); }
    }
    const r = { p, t0, dest, view };
    if (view && pv && !land && !same(pv, view)) r.pv = pv;
    const hookMs = (now() - t0) * 1000;
    after(0.02, () => bannerRead(r, vc, land, hookMs));
}
function bannerDidAppear(p) {
    after(0.02, () => {
        const r = recFor(p);
        if (!r || r.restored) return;
        const al = Q(r.view, "alpha");
        if (typeof al === "number" && al > 0.01) { stockHide(r); say(`banner ${r.bid || "-"}: alpha ${f2(al)} at did-appear: hidden again`); }
        natRelease(p, "did appear");
    });
}
function bannerWillDisappear(p, reason) {
    const why = str(reason) || "-";
    after(0.02, () => {
        const r = recFor(p), own = isOwner(p);
        say(`banner ${(r && r.bid) || "-"} goes: ${why}${own ? "" : " (not the element's banner)"}`);
        if (own && r && r.released) owner = null;               // let go by us: the element stays
        else if (own) { natBannerGone(p, "gone"); owner = null; }
        if (!hasDidDisappear && r) after(0.8, () => { stockRestore(r, "gone"); dropRec(r); });
    });
}
function bannerDidDisappear(p) {
    after(0.02, () => { const r = recFor(p); if (!r) return; stockRestore(r, "gone"); dropRec(r); });
}
function longLookWillPresent() {                                // pulled down: the real notification, as it is
    after(0.02, () => {
        const r = recFor(owner);
        say("long look: banner shown");
        if (r) stockRestore(r, "long look");
        if (owner) { natBannerGone(owner, "long look"); owner = null; }
    });
}

// ---------------------------------------------------------------- the element of the island
// Layout modes: 0 inactive, 1 minimal, 2 compact, 3 expanded, -1 gone.
const nat = {
    el: null, assert: null, alert: null, alertBlk: null, trail: null, trailText: null, trailC: null, lastMode: -1,
    lead: null, iconS: null, iconB: null, keep: null, gen: 0, owner: null, bid: null, openAt: 0, goneAt: 0, lastAt: 0,
    src: null, badge: null, av: null, avS: null, avB: null, avRound: 0,
};
const fmtW = [0, 0, 0];

function natText(t, f, col, lines) {
    const p = M(alloc("SBUISystemApertureTextContentProvider"), "initWithText:style:font:textColor:", t, 0, f, col);
    if (p && lines !== 1) Q(p, "setNumberOfLines:", lines);
    return p;
}
function natImage(img) {
    const a = alloc("SBUISystemApertureImageContentProvider");
    return img ? M(a, "initWithImage:", img) : M(a, "initWithSystemImageName:", "bell.fill");
}
function natSet(o, sel, v) { if (v && T(o, sel, v) === FAIL) say(`${cname(o)} has no ${sel}`); }
function natGoneAgo() { return nat.goneAt > 0 ? now() - nat.goneAt : 1e9; }
function natMode() { const m = Q(nat.el, "layoutMode"); return typeof m === "number" ? m : -9; }

// the provider's own swap (the system's text change, animated), else setText:
function natSwapText(p, t, c) {
    if (!p) return "none";
    if (c && T(p, "swapInText:textColor:", t, c) !== FAIL) return "swap";
    Q(p, "setText:", t);
    return "set";
}
// the trailing side: the name (its colour) when small, the time text in grey when large
function natTrailFor(m, tell) {
    if (!nat.trail || !nat.trailText) return;
    const how = natSwapText(nat.trail, m === 3 ? cfg.nowText : nat.trailText, m === 3 ? grey() : (nat.trailC || white()));
    if (tell) say(`trailing ${m === 3 ? "time" : "name"} (mode ${m}, ${how})`);
}

function natAlertOff(why) {
    const al = nat.alert;
    nat.alert = nat.alertBlk = null;
    if (al && T(al, "invalidateWithReason:", why) === FAIL) Q(al, "invalidate");
}
function nativeHide(why) {
    const a = nat.assert, el = nat.el;
    natAlertOff(why);
    nat.assert = nat.owner = nat.bid = null;
    nat.gen++;
    if (!a) return;
    nat.goneAt = now();
    Q(a, "invalidateWithReason:", why);
    say(`element removed (${why}, ${f1(nat.goneAt - nat.openAt)} s open)`);
    after(1.5, () => { if (nat.el === el && !nat.assert) { nat.el = null; nat.keep = null; } });
}
// the element goes, with its (hidden) banner: SpringBoard then shows its next banner at once
function natEnd(why) {
    const own = nat.owner;
    nativeHide(why);
    if (own && isOwner(own)) dismissOwnerBanner();
}

// ---------------------------------------------------------------- the picture
function natIconGet(bid, f) { return Q(K("UIImage"), "_applicationIconImageForBundleIdentifier:format:scale:", bid, f, scale); }
function natFmtFor(bid, pt) {              // the smallest app icon format at least pt wide, else the largest
    if (fmtW[0] + fmtW[1] + fmtW[2] < 1) {
        for (let f = 0; f <= 2; f++) { const s = Q(natIconGet(bid, f), "size"); if (Array.isArray(s)) fmtW[f] = s[0]; }
        say(`icon formats: ${fmtW.map((w, f) => `${f}=${f0(w)}`).join(" ")}`);
    }
    let best = -1, big = 2;
    for (let f = 0; f <= 2; f++) {
        if (fmtW[f] > fmtW[big]) big = f;
        if (fmtW[f] >= pt && (best < 0 || fmtW[f] < fmtW[best])) best = f;
    }
    return best >= 0 ? best : big;
}
// the point size the app icon has at pt (its format's own size); the group's picture is shown at that size too
function natIconPt(pt) {
    let best = -1;
    for (let f = 0; f <= 2; f++) if (fmtW[f] >= pt && (best < 0 || fmtW[f] < fmtW[best])) best = f;
    return best >= 0 ? fmtW[best] : pt;
}
// the leading view takes the image's own size (38 pt for a group picture, 28 for an app icon) and a transform on it
// is not drawn: the picture gets the app icon's point size, the same pixels at a larger scale
function natAvSized(av, pt, tell) {
    if (!av || pt < 1) return av;
    const z = Q(av, "size"), sc = Q(av, "scale");
    if (!Array.isArray(z) || typeof sc !== "number") return av;
    const px = z[0] * sc;
    if (px < 1 || Math.abs(z[0] - pt) < 0.5) return av;
    const cg = Q(av, "CGImage");
    if (!cg) { if (tell) say(`picture: no bitmap, kept ${f0(z[0])} pt`); return av; }
    const r = Q(K("UIImage"), "imageWithCGImage:scale:orientation:", cg, px / pt, Q(av, "imageOrientation") || 0);
    if (tell) { const rz = Q(r, "size"); say(`picture: ${f0(z[0])} pt -> ${f0(pt)} pt (read back ${Array.isArray(rz) ? f1(rz[0]) : "-"}, scale ${(px / pt).toFixed(2)})`); }
    return r || av;
}
function natAvSet(av) {
    nat.av = av;
    nat.avS = natAvSized(av, natIconPt(cfg.szS), true);
    nat.avB = natAvSized(av, natIconPt(cfg.szB), false);
}
function width(v) { const b = Q(v, "bounds"); return Array.isArray(b) ? b[2] : 0; }
// the picture and the badge of the stock icon (none when the banner has none, a plain app notification)
function natAvRead(src) {
    const out = { av: null, badge: null, round: 0 };
    if (!src) return out;
    const IV = K("UIImageView"), avv = findIn(src, K("NCAvatarView")), aiv = avv ? findIn(avv, IV) : null;
    if (aiv) {
        out.av = Q(aiv, "image");
        const w = width(aiv), wv = width(avv);
        const k = w > 0 ? (Q(Q(aiv, "layer"), "cornerRadius") || 0) / w : 0, k2 = wv > 0 ? (Q(Q(avv, "layer"), "cornerRadius") || 0) / wv : 0;
        out.round = Math.max(k, k2);
    }
    for (const v of list(Q(src, "subviews"))) {
        if (same(v, avv) || Q(v, "isKindOfClass:", IV) !== true) continue;
        const b = Q(v, "image");
        if (b) { out.badge = b; break; }
    }
    return out;
}
// the leading view at the size of the settings; a group's picture gets its corner and the badge at its lower right
function natLeadLayout(m, tell) {
    if (m < 1 && !tell) return;
    const pv = Q(nat.lead, "providedView");
    if (!pv) { if (tell) say("picture: no leading view"); return; }
    const s = m === 3 ? cfg.szB : cfg.szS;
    const cur = Q(pv, "explicitIntrinsicSize"), w0 = Array.isArray(cur) ? cur[0] : 0;
    let sized = false;
    if (Math.abs(w0 - s) > 0.5 && T(pv, "setExplicitIntrinsicSize:", [s, s]) !== FAIL) sized = true;
    for (const v of list(Q(pv, "subviews"))) {          // the picture's corner; none on an app icon
        if (nat.badge && same(v, nat.badge)) continue;
        const w = width(v), want = nat.av && w > 1 ? nat.avRound * w : 0, l = Q(v, "layer");
        if (Math.abs((Q(l, "cornerRadius") || 0) - want) > 0.25) { Q(l, "setCornerRadius:", want); Q(v, "setClipsToBounds:", want > 0); }
    }
    if (nat.av && !nat.badge) {
        nat.badge = M(alloc("UIImageView"), "initWithFrame:", [0, 0, 0, 0]);
        Q(nat.badge, "setAutoresizingMask:", 1 | 2 | 8 | 16);
        Q(pv, "addSubview:", nat.badge);
    }
    const b = Q(pv, "bounds") || [0, 0, 0, 0];
    if (nat.badge) {
        const w = b[2] > 1 ? Math.min(b[2], b[3]) : s, k = w * 0.42, want = [b[2] - k, b[3] - k, k, k];
        const had = Q(nat.badge, "frame") || [0, 0, 0, 0];
        if (Math.abs(had[0] - want[0]) > 0.5 || Math.abs(had[2] - want[2]) > 0.5) Q(nat.badge, "setFrame:", want);
    }
    if (tell) say(`picture: mode ${m}, view ${f0(b[2])}x${f0(b[3])}, size ${f0(w0)} -> ${s}${sized ? "" : " (kept)"}, ${nat.av ? "group picture with badge" : "app icon"}`);
}
// the picture into the leading image; the stock icon may not be drawn yet: asked again for 1 s
function natAvApply(g, n) {
    if (g !== nat.gen || !nat.assert || !nat.lead) return;
    const a = natAvRead(nat.src), m = natMode();
    if (a.av) {
        if (!same(a.av, nat.av)) { natAvSet(a.av); Q(nat.lead, "setImage:", m === 3 ? nat.avB : nat.avS); }
        nat.avRound = a.round;
        natLeadLayout(m, false);
        if (nat.badge) { Q(nat.badge, "setImage:", a.badge || nat.iconS); Q(nat.badge, "setHidden:", false); }
        say(`picture: group picture, badge ${a.badge ? "stock" : "app icon"} (try ${n + 1})`);
        natLeadLayout(m, true);
        return;
    }
    if (n < 5 && nat.src) { after(0.2, () => natAvApply(g, n + 1)); return; }
    if (nat.av) {                          // the last one's picture, this one has none: its app icon
        natAvSet(null);
        const im = m === 3 ? nat.iconB : nat.iconS;
        if (im) Q(nat.lead, "setImage:", im);
    }
    if (nat.badge) Q(nat.badge, "setHidden:", true);
    natLeadLayout(m, true);
}

// ---------------------------------------------------------------- while it is shown
function nativeWatch(g, n) {               // every 0.4 s while it is shown
    if (g !== nat.gen || !nat.el) return;
    const m = natMode(), was = nat.lastMode, changed = m !== was;
    if (changed) say(`element ${f1(now() - nat.openAt)} s: mode ${m}`);
    // SpringBoard closes a large element itself ~3 s after it opened (3 -> 0): ours ends then, with its banner
    if (was === 3 && (m === 0 || m === -1)) {
        nat.lastMode = m;
        natEnd("island closed by the system");
        return;
    }
    if (changed && (m === 3 || (was === 3 && m === 2))) natTrailFor(m, true);
    if (!nat.av && changed && nat.lead && nat.iconS && nat.iconB && (m === 3 || was === 3 || was === -1))
        Q(nat.lead, "setImage:", m === 3 ? nat.iconB : nat.iconS);
    if (nat.av && changed && nat.lead && nat.avS && nat.avB && (m === 3 || was === 3 || was === -1))
        Q(nat.lead, "setImage:", m === 3 ? nat.avB : nat.avS);
    if (m >= 1) natLeadLayout(m, changed);
    nat.lastMode = m;
    if (n < 60) after(0.4, () => nativeWatch(g, n + 1));
}

function natIsIdentity(o) { return !!o && has(o, "elementIdentifier") && has(o, "clientIdentifier"); }
// initWithIdentifier: takes an object that answers elementIdentifier and clientIdentifier, not a string
function natIdentity(n) {
    const elem = `${NATIVE_ID}.${n}`;      // a new one each time
    const makers = ["identificationWithClientIdentifier:elementIdentifier:", "elementIdentificationWithClientIdentifier:elementIdentifier:",
                    "identificationWithElementIdentifier:clientIdentifier:"];
    const inits = ["initWithClientIdentifier:elementIdentifier:", "initWithElementIdentifier:clientIdentifier:"];
    for (const name of ["SBSAElementIdentification", "SAElementIdentification", "SAUIElementIdentification"]) {
        const c = K(name);
        if (!c) continue;
        for (const mk of makers) {
            if (!has(c, mk)) continue;
            const ef = mk.includes("WithElement"), o = M(c, mk, ef ? elem : CLIENT_ID, ef ? CLIENT_ID : elem);
            if (natIsIdentity(o)) return o;
            say(`id: +[${name} ${mk}] gave ${cname(o)}`);
        }
        for (const it of inits) {
            if (Q(c, "instancesRespondToSelector:", it) !== true) continue;
            const ef = it.includes("WithElement"), o = M(M(c, "alloc"), it, ef ? elem : CLIENT_ID, ef ? CLIENT_ID : elem);
            if (natIsIdentity(o)) return o;
            say(`id: -[${name} ${it}] gave ${cname(o)}`);
        }
    }
    say("id: no known maker");
    return null;
}

// the time is up: gone, with its banner. Opened by a hold (not by us): kept while open, 20 s at most
function natHoldEnd(g, n) {
    if (g !== nat.gen || !nat.assert) return;
    if (natMode() === 3 && n < 20 && !(n === 0 && nat.alert)) {
        if (n === 0) say("open at the end of the time, kept while open");
        after(1, () => natHoldEnd(g, n + 1));
        return;
    }
    natEnd(n ? "closed after open" : "time");
}

// a new notification while ours is shown: its content goes into the same element, while it has most of its time left
function natUpdate(iS, iB, trailT, trailC, primT, secT, hold, own, bid) {
    const k = nat.keep;
    if (!nat.assert || !k || !primT || !k.prim || !k.sec) return false;
    const m = natMode(), age = now() - nat.openAt;
    if (m < 2 || (m === 3 && age > 1.2)) { say(`a new element for ${bid || "-"} (mode ${m}, the last open ${f1(age)} s)`); return false; }
    const how = natSwapText(k.prim, primT, cfg.titleC);
    natSwapText(k.sec, secT || " ", cfg.bodyC);
    nat.trailText = trailT || "•";
    nat.trailC = cfg.nameC || trailC || white();
    natTrailFor(m, false);
    if (iS && iB) {
        nat.iconS = iS; nat.iconB = iB;
        if (!nat.av) Q(k.lead, "setImage:", m === 3 ? iB : iS);
        if (k.mini) Q(k.mini, "setImage:", iS);
    }
    nat.owner = own;
    nat.bid = bid;
    nat.lastMode = m;
    const g = ++nat.gen, t = now();
    say(`${bid || "-"} into the open element (mode ${m}, text ${how}, open ${f1(age)} s, ${f1(t - nat.lastAt)} s after the last)`);
    nat.lastAt = t;
    nativeWatch(g, 0);
    natAvApply(g, 0);
    after(hold, () => natHoldEnd(g, 0));
    return true;
}

// what opens an element large (as Shazam's): its host told to prefer layout 3, with the reason the host already has
function natAlertLarge(g, n) {
    if (g !== nat.gen || !nat.assert || nat.alert) return;
    const host = Q(nat.el, "alertHost");
    if (!host) {
        if (n < 12) after(0.05, () => natAlertLarge(g, n + 1));
        else say(`large: no alert host after ${n + 1} tries`);
        return;
    }
    const p0 = Q(host, "layoutModePreference"), r0 = Q(p0, "layoutModeChangeReason");
    if (p0 && typeof r0 === "number" && r0 >= 0 && has(host, "_updatePreferredLayoutModeAssertionWithPreference:")) {
        const np = M(alloc("SAUILayoutModePreference"), "initWithPreferredLayoutMode:reason:", 3, r0);
        nat.alertBlk = np ? M(host, "_updatePreferredLayoutModeAssertionWithPreference:", np) : null;
        nat.alert = np;
    } else say(`large: preference not changed (${cname(p0)}, reason ${r0})`);
    say(`large: try ${n + 1} -> ${nat.alert ? "asked" : "not asked"}`);
    after(0.8, () => {
        if (g !== nat.gen) return;
        const m = natMode();
        if (m !== 3) { say(`large: mode ${m} after 0.8 s, not opened`); if (m >= 2) natTrailFor(m, true); }
    });
}

// image leading (and minimal), the name trailing, title and message for the large layout. Registered as preferred 2;
// the host's preference 3 then opens it large
function natPresent(icon, trailT, trailC, primT, secT, hold, own, bid, tag) {
    const test = tag === "test", tapBid = test ? null : bid;
    let iS = icon, iB = icon;
    if (bid) {
        const fs = natFmtFor(bid, cfg.szS), fb = natFmtFor(bid, cfg.szB);
        const a = natIconGet(bid, fs), b = fb === fs ? a : natIconGet(bid, fb);
        if (a) iS = a;
        if (b) iB = b;
    }
    if (!own) nat.src = null;              // the test: no stock icon
    if ((own || test) && nat.assert && natUpdate(iS, iB, trailT, trailC, primT, secT, hold, own, tapBid)) return true;
    if (nat.assert) nativeHide(`next ${tag}`);
    const startBig = cfg.big, a = natAvRead(nat.src);
    const avS = natAvSized(a.av, natIconPt(cfg.szS), true), avB = natAvSized(a.av, natIconPt(cfg.szB), false);
    const lead = natImage(a.av ? (startBig ? avB : avS) : (startBig ? iB : iS)), mini = natImage(iS);
    const tt = trailT || "•", tc = cfg.nameC || trailC || white();
    // opening large: the time text at once (the name, in its colour, would show while it grows)
    const trail = natText(startBig ? cfg.nowText : tt, font(cfg.bodySz, true), startBig ? grey() : tc, 1);
    const prim = primT ? natText(primT, font(cfg.titleSz, true), cfg.titleC, 1) : null;
    const sec = primT ? natText(secT || " ", font(cfg.bodySz, false), cfg.bodyC, 2) : null;
    const cp = M(alloc("SBUISystemApertureContentProvider"), "init");
    if (!cp || !lead || !trail) { say("no content provider, stop"); return false; }
    natSet(cp, "setLeadingContentViewProvider:", lead);
    natSet(cp, "setTrailingContentViewProvider:", trail);
    natSet(cp, "setMinimalContentViewProvider:", mini);
    natSet(cp, "setPrimaryContentViewProvider:", prim);
    natSet(cp, "setSecondaryContentViewProvider:", sec);
    const ident = natIdentity(nat.gen + 1);
    if (!ident) { say("no identity, stop (no element made)"); return false; }
    const el = M(alloc("SBAlertProvidedContentElement"), "initWithIdentifier:contentProvider:", ident, cp);
    if (!el) { say("no element, stop"); return false; }
    M(el, "setMinimumSupportedLayoutMode:", 1);
    M(el, "setMaximumSupportedLayoutMode:", 3);
    M(el, "setPreferredLayoutMode:", 2);
    const coord = Q(app(), "systemApertureCoordinator");
    if (!has(coord, "registerElement:")) { say("no coordinator, stop"); return false; }
    const asr = M(coord, "registerElement:", el), t = now();
    say(`${tag}: registered -> ${cname(asr)} (${a.av ? "group picture" : "app icon"}, ${secT ? secT.length : 0} chars, ${f1(t - nat.lastAt)} s after the last)`);
    if (!asr) return false;
    Object.assign(nat, {
        el, assert: asr, owner: own, bid: tapBid, trail, lead, iconS: iS, iconB: iB, trailText: tt, trailC: tc, lastMode: -1,
        badge: null, av: a.av, avS, avB, avRound: a.round, openAt: t, lastAt: t,
        keep: { cp, ident, lead, trail, mini, prim, sec },
    });
    const g = ++nat.gen;
    nativeWatch(g, 0);
    natAvApply(g, 0);
    if (startBig) natAlertLarge(g, 0);
    after(hold, () => natHoldEnd(g, 0));
    return true;
}

// a banner came: its picture, its name trailing, title and message when large
function natNotify(p, name, bid, msg, accent) {
    const t0 = now();
    const icon = bid ? natIconGet(bid, 2) : null;
    name = name || "Notification";
    if (msg) msg = msg.replace(/\s*\n+\s*/g, " ");
    nat.src = iconSrc;
    const ok = natPresent(icon, cut(name, 10), accent, name, msg, cfg.hold, p, bid, "notification");
    say(`notification ${bid || "-"}: ${ok ? "shown" : "not shown"} (${f0((now() - t0) * 1000)} ms)`);
    if (!ok) stockRestore(recFor(p), "no element");   // nothing on the island: the banner back
}

// the banner goes on its own (swiped, replaced): the element goes too, unless it is open large
function natBannerGone(p, why) {
    if (!nat.assert || !same(nat.owner, p)) return;
    if (natMode() === 3) { nat.owner = null; say(`banner ${why} while open: kept, a tap opens the app`); return; }
    nativeHide(`banner ${why}`);
}

// SpringBoard keeps a banner ~3 s before its next one comes: once the element shows it, the hidden banner is let go
function natRelease(p, when) {
    const r = recFor(p);
    if (!r || r.restored || r.released) return;
    if (!isOwner(p) || !same(nat.owner, p)) return;
    r.released = true;
    say(`banner ${r.bid || "-"}: let go at ${when} (${f2(now() - r.t0)} s), the element keeps it`);
    releasedAt = now();
    dismissOwnerBanner();
}

function natDefaultAction(p) {             // the banner's own tap: opens the notification (its app, its thread)
    const vc = controllerOf(p);
    if (T(vc, "_executeDefaultAction:", true) === FAIL) { say(`${cname(vc)} has no default action`); return false; }
    say("default action run");
    return true;
}
function frontApp() { const fa = Q(app(), "_accessibilityFrontMostApplication"); return fa ? str(Q(fa, "bundleIdentifier")) : null; }
function natOpenApp(bid) {
    const r = T(app(), "launchApplicationWithIdentifier:suspended:", bid, false);
    if (r !== FAIL) { say(`open ${bid} -> ${r}`); return; }
    const ws = Q(K("LSApplicationWorkspace"), "defaultWorkspace"), r2 = T(ws, "openApplicationWithBundleID:", bid);
    say(r2 !== FAIL ? `open ${bid} (workspace) -> ${r2}` : `no way to open ${bid}`);
}
function natTapped(eid) {
    const own = nat.owner, bid = nat.bid;
    say(`element tapped (${eid}, mode ${natMode()}): ${own ? "open the notification" : bid ? "open the app" : "remove it"}`);
    nativeHide("tapped");
    if (own && natDefaultAction(own)) {
        after(0.8, () => {
            const fb = frontApp();
            say(`front app 0.8 s after the tap: ${fb || "(home screen)"}`);
            if (bid && fb !== bid) { say(`the action opened nothing, open ${bid}`); natOpenApp(bid); }
        });
        return;
    }
    if (bid) natOpenApp(bid);
}

// the "Test" switch: a sample in the element, opened large as a real one; again while it is open, the new text goes in
let testN = 0;
function runTest() {
    const msg = (testN++ % 2) ? "A slightly longer message, to see whether two lines fit and nothing is cut off." : "Notisland is running 👋";
    const bid = "com.apple.Preferences";
    say("test");
    natPresent(natIconGet(bid, 2), "Notisland", white(), "Notisland", msg, cfg.hold, null, bid, "test");
}

function offAll() {
    nativeHide("off");
    owner = null;
    for (const r of recs) stockRestore(r, "off");
    recs = [];
}


// ---------------------------------------------------------------- liquid-glass background (from GlassIsland by Hann)
// The island's black body is drawn by SBSystemApertureContainerView's two
// key-line views; SpringBoard's own sbh_applyClearGlass / sbh_applyGlass
// puts Liquid Glass on them. Turning the glass switch (or the plugin) off
// removes the glass and restores full opacity.
let glassOn = true, glassStyleApplied = null, glassTold = "";
function keyLineViews(container) {
    const out = [];
    for (const key of ["_lightBkgKeyLineView", "_darkBkgKeyLineView"]) {
        const v = Q(container, "valueForKey:", key);
        if (v) out.push(v);
    }
    return out;
}
function glassStyleView(v) {
    const want = glassOn && cfg.glass;
    if (want) {
        if (glassStyleApplied && glassStyleApplied !== cfg.glassStyle && Q(v, "sbh_hasGlass") === true)
            Q(v, "sbh_removeGlass");
        if (Q(v, "sbh_hasGlass") !== true)
            Q(v, cfg.glassStyle === "常规" ? "sbh_applyGlass" : "sbh_applyClearGlass");
        Q(v, "setAlpha:", cfg.glassOpacity / 100);
    } else {
        if (Q(v, "sbh_hasGlass") === true) Q(v, "sbh_removeGlass");
        Q(v, "setAlpha:", 1);
    }
}
function glassApply() {
    let n = 0;
    try {
        for (const c of list(views("SBSystemApertureContainerView")))
            for (const v of keyLineViews(c)) { glassStyleView(v); n++; }
    } catch (e) { say(`glass: ${e}`); }
    glassStyleApplied = (glassOn && cfg.glass) ? cfg.glassStyle : null;
    const told = `${n}/${glassOn && cfg.glass ? cfg.glassStyle + " " + cfg.glassOpacity + "%" : "off"}`;
    if (told !== glassTold) { glassTold = told; say(`glass background: ${told}, ${n} key-line views`); }
    return n;
}
hook("SBSystemApertureContainerView", "_updateShadowStyleIfNeeded", (self, orig) => {
    orig();
    for (const v of keyLineViews(self)) glassStyleView(v);
});
hook("SBSystemApertureContainerView", "setKeyLineMode:", (self, orig, mode) => {
    orig(mode);
    for (const v of keyLineViews(self)) glassStyleView(v);
});

// ---------------------------------------------------------------- hooks
const D = "SBNotificationBannerDestination";
const hAppear = hook(D, "presentableWillAppearAsBanner:", (self, orig, p) => {
    orig();
    try { bannerWillAppear(self, p); } catch (e) { say(`will appear: ${e}`); }
});
const hDisappear = hook(D, "presentableWillDisappearAsBanner:withReason:", (self, orig, p, reason) => {
    try { bannerWillDisappear(p, reason); } catch (e) { say(`will disappear: ${e}`); }
    orig();
});
const hDidAppear = hook(D, "presentableDidAppearAsBanner:", (self, orig, p) => {
    orig();
    try { bannerDidAppear(p); } catch (e) { say(`did appear: ${e}`); }
});
hasDidDisappear = hook(D, "presentableDidDisappearAsBanner:withReason:", (self, orig, p, reason) => {
    orig();
    try { bannerDidDisappear(p); } catch (e) { say(`did disappear: ${e}`); }
});
const hLongLook = hook(D, "longLookWillPresentForNotificationViewController:", (self, orig, vc) => {
    try { longLookWillPresent(); } catch (e) { say(`long look: ${e}`); }
    orig();
});
const hTap = hook("SAUIElementViewController", "handleElementTap:", (self, orig, t) => {
    const r = orig();
    if (nat.assert) after(0.02, () => {
        const eid = str(Q(Q(self, "elementViewProvider"), "elementIdentifier"));
        if (nat.assert && eid && eid.startsWith(NATIVE_ID)) natTapped(eid);
    });
    return r;
});

loadSettings();
glassApply();
after(2, glassApply);
every(5, glassApply);
let lastTest = !!P("test");
onPrefs(() => {
    loadSettings();
    glassApply();
    const t = !!P("test");
    if (t !== lastTest) { lastTest = t; runTest(); }
});
onSwitch(on => { glassOn = on; if (on) loadSettings(); else offAll(); glassApply(); });
say(`ready ${VERSION}: hooks appear ${hAppear}, disappear ${hDisappear}, did appear ${hDidAppear}, did disappear ${hasDidDisappear}, ` +
    `long look ${hLongLook}, tap ${hTap}${hAppear && hDisappear ? "" : " - banners are not seen, only the test works"}; ${device.model}, @${scale}x`);
