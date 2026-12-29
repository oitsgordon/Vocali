import UIKit
import Capacitor
import WebKit

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // Override point for customization after application launch.
        return true
    }

    func applicationWillResignActive(_ application: UIApplication) {
        // Sent when the application is about to move from active to inactive state. This can occur for certain types of temporary interruptions (such as an incoming phone call or SMS message) or when the user quits the application and it begins the transition to the background state.
        // Use this method to pause ongoing tasks, disable timers, and invalidate graphics rendering callbacks. Games should use this method to pause the game.
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
        // Use this method to release shared resources, save user data, invalidate timers, and store enough application state information to restore your application to its current state in case it is terminated later.
        // If your application supports background execution, this method is called instead of applicationWillTerminate: when the user quits.
    }

    func applicationWillEnterForeground(_ application: UIApplication) {
        // Called as part of the transition from the background to the active state; here you can undo many of the changes made on entering the background.
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        // Restart any tasks that were paused (or not yet started) while the application was inactive. If the application was previously in the background, optionally refresh the user interface.
    }

    func applicationWillTerminate(_ application: UIApplication) {
        // Called when the application is about to terminate. Save data if appropriate. See also applicationDidEnterBackground:.
    }

    func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {
        // Called when the app was launched with a url. Feel free to add additional processing here,
        // but if you want the App API to support tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(app, open: url, options: options)
    }

    func application(_ application: UIApplication, continue userActivity: NSUserActivity, restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
        // Called when the app was launched with an activity, including Universal Links.
        // Feel free to add additional processing here, but if you want the App API to support
        // tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(application, continue: userActivity, restorationHandler: restorationHandler)
    }

}

/// The app's main screen. Owns the iOS edge swipe to go back and registers
/// the SwipeBack plugin the web app uses to drive it.
class MainViewController: CAPBridgeViewController {
    private let swipeBackPlugin = SwipeBackPlugin()
    private let edgeSwipe = EdgeSwipeBack()

    override func capacitorDidLoad() {
        swipeBackPlugin.edgeSwipe = edgeSwipe
        edgeSwipe.plugin = swipeBackPlugin
        bridge?.registerPluginInstance(swipeBackPlugin)
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        if let webView = webView {
            edgeSwipe.attach(to: webView)
        }
    }
}

/// The web app tells this plugin which screen is showing and whether it has
/// a back button. The native edge swipe then moves the page at the screen's
/// full refresh rate and asks the web app to go back when the swipe lands.
@objc(SwipeBackPlugin)
public class SwipeBackPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SwipeBackPlugin"
    public let jsName = "SwipeBack"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "setEnabled", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setState", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "capture", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "finishBack", returnType: CAPPluginReturnPromise)
    ]

    weak var edgeSwipe: EdgeSwipeBack?

    /// Turns WebKit's own history swipe on or off. Kept for older web builds.
    @objc func setEnabled(_ call: CAPPluginCall) {
        let enabled = call.getBool("enabled") ?? true
        DispatchQueue.main.async {
            self.bridge?.webView?.allowsBackForwardNavigationGestures = enabled
            call.resolve()
        }
    }

    /// The screen showing now, whether swiping back is allowed on it, and
    /// the path its back button leads to.
    @objc func setState(_ call: CAPPluginCall) {
        let enabled = call.getBool("enabled") ?? false
        let path = call.getString("path") ?? ""
        let backPath = call.getString("backPath")
        let confirms = call.getBool("confirms") ?? false
        DispatchQueue.main.async {
            self.edgeSwipe?.update(enabled: enabled, path: path, backPath: backPath, confirms: confirms)
            call.resolve(["native": true])
        }
    }

    /// Keeps a picture of the current screen, taken as you leave it, to show
    /// underneath the page when you later swipe back to it.
    @objc func capture(_ call: CAPPluginCall) {
        let path = call.getString("path") ?? ""
        let atTop = call.getBool("atTop") ?? false
        DispatchQueue.main.async {
            self.edgeSwipe?.capture(path: path, atTop: atTop)
            call.resolve()
        }
    }

    /// The web app's answer after a swipe asked it to go back: "done" when
    /// the previous screen is showing, "stayed" when it asked first.
    @objc func finishBack(_ call: CAPPluginCall) {
        let result = call.getString("result") ?? "done"
        DispatchQueue.main.async {
            self.edgeSwipe?.finish(result: result)
            call.resolve()
        }
    }

    func requestBack() {
        notifyListeners("back", data: [:])
    }
}

/// iOS-style interactive swipe back. While you drag, a picture of the page
/// follows your finger over a picture of the screen you are going back to,
/// all in UIKit, so it tracks at 120Hz on ProMotion iPhones. When the swipe
/// lands, the web app runs the screen's own back button underneath, and the
/// pictures fade away once the real screen is ready.
final class EdgeSwipeBack: NSObject, UIGestureRecognizerDelegate {
    private enum Phase {
        case idle, dragging, leaving, returning, revealing
    }

    weak var plugin: SwipeBackPlugin?
    private weak var webView: WKWebView?
    private var pan: UIScreenEdgePanGestureRecognizer?

    private var enabled = false
    private var currentPath = ""
    private var backPath: String?
    /// The screen asks "leave?" first, so the page resists instead of leaving.
    private var confirms = false
    private var resisting = false

    private var snapshots: [String: UIView] = [:]
    private var snapshotOrder: [String] = []
    private let maxSnapshots = 6

    private var phase = Phase.idle
    private var overlay: UIView?
    private var underlay: UIView?
    private var dim: UIView?
    private var page: UIView?
    private var leaveAnimationDone = false
    private var landed = false
    private var failsafe: DispatchWorkItem?

    private let backdropColor = UIColor(red: 1.0, green: 0.973, blue: 0.925, alpha: 1)
    private let shadowColor = UIColor(red: 7 / 255, green: 50 / 255, blue: 71 / 255, alpha: 1)
    private let parallax: CGFloat = 0.3
    private let resistance: CGFloat = 0.25
    private let maxDim: CGFloat = 0.08

    func attach(to webView: WKWebView) {
        self.webView = webView
        webView.allowsBackForwardNavigationGestures = false

        let pan = UIScreenEdgePanGestureRecognizer(target: self, action: #selector(handlePan(_:)))
        pan.edges = .left
        pan.delegate = self
        webView.addGestureRecognizer(pan)
        webView.scrollView.panGestureRecognizer.require(toFail: pan)
        self.pan = pan
    }

    func update(enabled: Bool, path: String, backPath: String?, confirms: Bool) {
        self.enabled = enabled
        self.currentPath = path
        self.backPath = backPath
        self.confirms = confirms
    }

    func capture(path: String, atTop: Bool) {
        guard phase == .idle, !path.isEmpty else { return }
        guard atTop, let webView = webView,
              let snapshot = webView.snapshotView(afterScreenUpdates: false) else {
            // The screen will reopen scrolled to the top, so a picture of
            // it scrolled down would jump. Show the plain background instead.
            snapshots[path] = nil
            snapshotOrder.removeAll { $0 == path }
            return
        }
        snapshots[path] = snapshot
        snapshotOrder.removeAll { $0 == path }
        snapshotOrder.append(path)
        while snapshotOrder.count > maxSnapshots {
            let oldest = snapshotOrder.removeFirst()
            snapshots[oldest] = nil
        }
    }

    func finish(result: String) {
        guard phase == .leaving else { return }
        if result == "stayed" {
            // The screen asked "are you sure?", so bring the page back to show it.
            returnPage(velocity: 0)
            return
        }
        landed = true
        if leaveAnimationDone {
            reveal()
        }
    }

    // MARK: Gesture

    func gestureRecognizerShouldBegin(_ gestureRecognizer: UIGestureRecognizer) -> Bool {
        guard gestureRecognizer === pan else { return true }
        return enabled && phase == .idle && webView != nil
    }

    @objc private func handlePan(_ pan: UIScreenEdgePanGestureRecognizer) {
        guard let webView = webView else { return }
        let width = max(1, webView.bounds.width)
        let x = max(0, pan.translation(in: webView).x)

        switch pan.state {
        case .began:
            guard beginSwipe(in: webView) else {
                pan.isEnabled = false
                pan.isEnabled = true
                return
            }
            resisting = confirms
            move(to: resisting ? x * resistance : x, width: width)
        case .changed:
            guard phase == .dragging else { return }
            move(to: resisting ? x * resistance : x, width: width)
        case .ended:
            guard phase == .dragging else { return }
            let velocity = pan.velocity(in: webView).x
            let complete = velocity > 500 || (velocity > -500 && x > width / 2)
            if resisting {
                // Spring back, then let the web app ask "leave?".
                returnPage(velocity: 0)
                if complete { plugin?.requestBack() }
            } else if complete {
                leave(from: x, velocity: velocity, width: width)
            } else {
                returnPage(velocity: velocity)
            }
        case .cancelled, .failed:
            guard phase == .dragging else { return }
            returnPage(velocity: 0)
        default:
            break
        }
    }

    private func beginSwipe(in webView: WKWebView) -> Bool {
        guard phase == .idle,
              let pageSnapshot = webView.snapshotView(afterScreenUpdates: false) else { return false }

        let bounds = webView.bounds
        let container = UIView(frame: bounds)
        container.backgroundColor = backdropColor
        container.clipsToBounds = true

        let under: UIView
        if let back = backPath, back != currentPath, let snapshot = snapshots[back] {
            under = snapshot
        } else {
            under = UIView()
            under.backgroundColor = backdropColor
        }
        under.transform = .identity
        under.frame = bounds
        container.addSubview(under)

        let dimView = UIView(frame: bounds)
        dimView.backgroundColor = .black
        dimView.alpha = maxDim
        container.addSubview(dimView)

        pageSnapshot.transform = .identity
        pageSnapshot.frame = bounds
        pageSnapshot.layer.shadowColor = shadowColor.cgColor
        pageSnapshot.layer.shadowOpacity = 0.18
        pageSnapshot.layer.shadowRadius = 10
        pageSnapshot.layer.shadowOffset = CGSize(width: -2, height: 0)
        pageSnapshot.layer.shadowPath = UIBezierPath(rect: CGRect(origin: .zero, size: bounds.size)).cgPath
        container.addSubview(pageSnapshot)

        webView.addSubview(container)

        overlay = container
        underlay = under
        dim = dimView
        page = pageSnapshot
        leaveAnimationDone = false
        landed = false
        phase = .dragging
        return true
    }

    private func move(to x: CGFloat, width: CGFloat) {
        let progress = min(1, max(0, x / width))
        page?.transform = CGAffineTransform(translationX: x, y: 0)
        underlay?.transform = CGAffineTransform(translationX: -parallax * width * (1 - progress), y: 0)
        dim?.alpha = maxDim * (1 - progress)
    }

    private func springVelocity(_ velocity: CGFloat, distance: CGFloat) -> CGFloat {
        guard abs(distance) > 1 else { return 0 }
        return min(30, max(0, velocity / distance))
    }

    private func leave(from x: CGFloat, velocity: CGFloat, width: CGFloat) {
        phase = .leaving
        plugin?.requestBack()
        startFailsafe()

        UIView.animate(
            withDuration: 0.34,
            delay: 0,
            usingSpringWithDamping: 1,
            initialSpringVelocity: springVelocity(velocity, distance: width - x),
            options: [.curveLinear, .beginFromCurrentState],
            animations: { self.move(to: width, width: width) },
            completion: { _ in
                guard self.phase == .leaving else { return }
                self.leaveAnimationDone = true
                if self.landed {
                    self.reveal()
                }
            }
        )
    }

    private func returnPage(velocity: CGFloat) {
        guard let page = page else {
            removeOverlay()
            return
        }
        phase = .returning
        let width = max(1, overlay?.bounds.width ?? 1)
        let x = page.transform.tx

        UIView.animate(
            withDuration: 0.3,
            delay: 0,
            usingSpringWithDamping: 1,
            initialSpringVelocity: springVelocity(-velocity, distance: x),
            options: [.curveLinear, .beginFromCurrentState],
            animations: { self.move(to: 0, width: width) },
            completion: { _ in self.removeOverlay() }
        )
    }

    private func reveal() {
        guard let overlay = overlay else {
            removeOverlay()
            return
        }
        phase = .revealing
        UIView.animate(
            withDuration: 0.16,
            delay: 0.03,
            options: [.curveEaseOut],
            animations: { overlay.alpha = 0 },
            completion: { _ in self.removeOverlay() }
        )
    }

    private func startFailsafe() {
        failsafe?.cancel()
        let work = DispatchWorkItem { [weak self] in
            guard let self = self, self.phase != .idle else { return }
            // Never leave the app covered, whatever happened on the web side.
            if self.phase == .leaving {
                self.reveal()
            } else {
                self.removeOverlay()
            }
        }
        failsafe = work
        DispatchQueue.main.asyncAfter(deadline: .now() + 2.5, execute: work)
    }

    private func removeOverlay() {
        failsafe?.cancel()
        failsafe = nil
        overlay?.removeFromSuperview()
        underlay?.transform = .identity
        overlay = nil
        underlay = nil
        dim = nil
        page = nil
        phase = .idle
    }
}
