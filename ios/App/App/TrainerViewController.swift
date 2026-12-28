import Capacitor
import UIKit
import WebKit

/// Keeps the web view clear of the status bar, the notch and the rounded corners, so the page needs no layout of its
/// own for them. The web view still reaches the bottom edge (the page's CSS handles the home indicator) until the
/// keyboard opens: then it ends where the keyboard starts, so a dialog's text field is never hidden behind it.
final class SafeAreaContainerViewController: UIViewController {
    private let content: UIViewController
    private var bottom: NSLayoutConstraint?
    private let opening = OpeningCover()

    init(_ content: UIViewController) {
        self.content = content
        super.init(nibName: nil, bundle: nil)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError("not used") }

    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent } // white on the blue bar
    override var childForStatusBarHidden: UIViewController? { content }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 29 / 255, green: 63 / 255, blue: 208 / 255, alpha: 1) // --color-accent, the blue of the header
        overrideUserInterfaceStyle = .light // the page is always light: keyboard and share sheet match it
        addChild(content)
        content.view.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(content.view)
        let bottom = content.view.bottomAnchor.constraint(equalTo: view.bottomAnchor)
        self.bottom = bottom
        NSLayoutConstraint.activate([
            content.view.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            content.view.leadingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.leadingAnchor),
            content.view.trailingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.trailingAnchor),
            bottom
        ])
        content.didMove(toParent: self)
        opening.frame = view.bounds
        opening.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(opening)
        opening.show()
        (content as? TrainerViewController)?.onOpening = { [opening] isOpening in isOpening ? opening.show() : opening.hide() }
        NotificationCenter.default.addObserver(self, selector: #selector(keyboardWillChangeFrame),
                                               name: UIResponder.keyboardWillChangeFrameNotification, object: nil)
    }

    @objc private func keyboardWillChangeFrame(_ note: Notification) {
        guard let end = note.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? CGRect else { return }
        let frame = view.convert(end, from: nil)
        bottom?.constant = -max(0, view.bounds.maxY - frame.minY)
        let duration = note.userInfo?[UIResponder.keyboardAnimationDurationUserInfoKey] as? Double ?? 0.25
        UIView.animate(withDuration: duration) { self.view.layoutIfNeeded() }
    }
}

/// What is seen while the page loads: when the app starts, and when iOS ended the page to save memory and it loads again.
/// The logo is where the launch screen has it, so the words just appear under it.
final class OpeningCover: UIView {
    private static let languageKey = "opening.language"
    /// The languages of the page (js/ludus.js).
    private static let texts = [
        "es": "Abriendo Black Pawn…",
        "en": "Opening Black Pawn…",
        "pt": "Abrindo o Black Pawn…",
        "fr": "Ouverture de Black Pawn…",
        "de": "Black Pawn wird geöffnet …",
        "it": "Apertura di Black Pawn…",
        "ru": "Black Pawn открывается…"
    ]
    private let words = UILabel()
    private let spinner = UIActivityIndicatorView(style: .medium)
    private var turn = 0

    init() {
        super.init(frame: .zero)
        backgroundColor = UIColor(red: 29 / 255, green: 63 / 255, blue: 208 / 255, alpha: 1) // --color-accent, as in LaunchScreen
        let logo = UIImageView(image: UIImage(named: "LaunchLogo"))
        words.textColor = .white
        words.font = .preferredFont(forTextStyle: .headline)
        words.adjustsFontForContentSizeCategory = true
        words.textAlignment = .center
        words.numberOfLines = 0
        spinner.color = .white
        let below = UIStackView(arrangedSubviews: [words, spinner])
        below.axis = .vertical
        below.spacing = 16
        [logo, below].forEach {
            $0.translatesAutoresizingMaskIntoConstraints = false
            addSubview($0)
        }
        NSLayoutConstraint.activate([
            logo.centerXAnchor.constraint(equalTo: centerXAnchor),
            logo.centerYAnchor.constraint(equalTo: centerYAnchor),
            logo.widthAnchor.constraint(equalToConstant: 112),
            logo.heightAnchor.constraint(equalToConstant: 112),
            below.topAnchor.constraint(equalTo: logo.bottomAnchor, constant: 24),
            below.leadingAnchor.constraint(equalTo: leadingAnchor, constant: 24),
            below.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -24)
        ])
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError("not used") }

    /// The language chosen in the page, for the next time; before the first time, the iPhone's.
    static func remember(language: String) {
        UserDefaults.standard.set(language, forKey: languageKey)
    }

    func show() {
        let wanted = [UserDefaults.standard.string(forKey: Self.languageKey)].compactMap { $0 } + Locale.preferredLanguages
        words.text = wanted.lazy.compactMap { Self.texts[String($0.prefix(2))] }.first ?? Self.texts["en"]
        spinner.startAnimating()
        layer.removeAllAnimations()
        alpha = 1
        isHidden = false
        turn += 1
        // A page that never says it is ready must not stay hidden: it may be showing what went wrong.
        DispatchQueue.main.asyncAfter(deadline: .now() + 12) { [weak self, turn] in
            if self?.turn == turn { self?.hide() }
        }
    }

    func hide() {
        guard !isHidden else { return }
        turn += 1
        UIView.animate(withDuration: 0.2, animations: { self.alpha = 0 }, completion: { finished in
            guard finished else { return }
            self.isHidden = true
            self.spinner.stopAnimating()
        })
    }
}

/// The trainer's web view plus what the page cannot do alone on iOS (its side is ios/native.js): a copy of the progress
/// outside web storage, which iOS may clear, haptic feedback, the progress file in iCloud, the Google sign-in
/// and voice feedback.
final class TrainerViewController: CAPBridgeViewController, WKScriptMessageHandler, WKScriptMessageHandlerWithReply {
    private var icloud: ICloudFile?
    private lazy var google = GoogleSignIn(view: webView)
    private lazy var feedback = Feedback(host: self) { [weak self] event in self?.tellPage(event, on: "feedback") }
    private var leaving = UIBackgroundTaskIdentifier.invalid
    private var loading: NSKeyValueObservation?
    /// true when the page starts to load, false when it says it can be seen (ios/native.js, "ready").
    var onOpening: ((Bool) -> Void)?

    override func capacitorDidLoad() {
        guard let controller = webView?.configuration.userContentController else { return }
        controller.add(self, name: "ludus")
        loading = webView?.observe(\.isLoading, options: [.new]) { [weak self] _, change in
            if change.newValue == true { DispatchQueue.main.async { self?.onOpening?(true) } }
        }
        if let script = ProgressBackup.restoreScript() {
            controller.addUserScript(WKUserScript(source: script, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        controller.addScriptMessageHandler(self, contentWorld: .page, name: "ludusCloud")
        shareTextSize()
        NotificationCenter.default.addObserver(self, selector: #selector(shareTextSize), name: UIContentSizeCategory.didChangeNotification, object: nil)
        guard ICloudFile.isBuiltIn else { return }
        controller.addUserScript(WKUserScript(source: "window.LUDUS_ICLOUD = true;", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        icloud = ICloudFile { [weak self] event in self?.tellPage(event, on: "icloud") }
        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(willLeave), name: UIApplication.willResignActiveNotification, object: nil)
        center.addObserver(self, selector: #selector(stay), name: UIApplication.didBecomeActiveNotification, object: nil)
    }

    /// The text size chosen in the iPhone's settings, as a multiple of the standard one (body text is 17 points):
    /// for the page's next load and, when it changes with the app open, for the page on screen (js/settings.js).
    @objc private func shareTextSize() {
        let scale = Double(UIFont.preferredFont(forTextStyle: .body).pointSize / 17)
        webView?.configuration.userContentController.addUserScript(
            WKUserScript(source: "window.LUDUS_TEXT_SCALE = \(scale);", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        webView?.evaluateJavaScript("window.Ludus && Ludus.Settings && Ludus.Settings.setSystemTextScale(\(scale))")
    }

    private func tellPage(_ event: [String: Any], on part: String) {
        guard let data = try? JSONSerialization.data(withJSONObject: event) else { return }
        webView?.evaluateJavaScript("window.LudusNative && LudusNative.\(part) && LudusNative.\(part).emit(\(String(decoding: data, as: UTF8.self)))")
    }

    /// A few seconds more in the background, so the page can finish writing to iCloud.
    @objc private func willLeave() {
        stay()
        leaving = UIApplication.shared.beginBackgroundTask { [weak self] in self?.stay() }
        let task = leaving
        DispatchQueue.main.asyncAfter(deadline: .now() + 8) { [weak self] in
            if self?.leaving == task { self?.stay() }
        }
    }

    @objc private func stay() {
        guard leaving != .invalid else { return }
        UIApplication.shared.endBackgroundTask(leaving)
        leaving = .invalid
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage,
                               replyHandler: @escaping (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame, let body = message.body as? [String: Any] else { return replyHandler(nil, "refused") }
        switch body["type"] as? String {
        case "icloud":
            guard let icloud else { return replyHandler(nil, "unavailable") }
            icloud.handle(body) { replyHandler($0, nil) }
        case "google":
            Task { @MainActor in replyHandler(await google.handle(body), nil) }
        case "feedback":
            Task { @MainActor in replyHandler(await feedback.handle(body), nil) }
        default:
            replyHandler(nil, "unknown")
        }
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let body = message.body as? [String: Any] else { return }
        switch body["type"] as? String {
        case "backup":
            if let text = body["text"] as? String { ProgressBackup.save(text) }
        case "haptic":
            if let pattern = body["pattern"] as? [Double] { Haptics.play(pattern) }
        case "ready":
            if let language = body["language"] as? String { OpeningCover.remember(language: language) }
            onOpening?(false)
        case "awake":
            UIApplication.shared.isIdleTimerDisabled = body["on"] as? Bool ?? false
        default:
            break
        }
    }
}

enum ProgressBackup {
    private static let maxBytes = 20 * 1024 * 1024

    private static func fileURL() throws -> URL {
        try FileManager.default
            .url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
            .appendingPathComponent("progress-backup.json")
    }

    /// `text` is a JSON object: every localStorage key of the page with its string value.
    static func save(_ text: String) {
        let data = Data(text.utf8)
        guard data.count <= maxBytes, isValid(data) else { return }
        do {
            try data.write(to: fileURL(), options: .atomic)
        } catch {
            NSLog("Ludus: the progress backup could not be written: %@", error.localizedDescription)
        }
    }

    /// Runs before the page's own scripts. Web storage wins whenever it still has the marker native.js leaves; the
    /// session flag stops a reload after "delete all data" from bringing back what was just deleted.
    static func restoreScript() -> String? {
        guard let url = try? fileURL(), let data = try? Data(contentsOf: url), isValid(data),
              let json = String(data: data, encoding: .utf8) else { return nil }
        return """
        (function (saved) {
          try {
            if (localStorage.getItem("ludus.native.v1") || sessionStorage.getItem("ludus.native.checked")) return;
            Object.keys(saved).forEach(function (key) {
              if (localStorage.getItem(key) === null) localStorage.setItem(key, saved[key]);
            });
          } catch (error) { console.error("[Ludus] progress could not be restored", error); }
        })(\(json));
        """
    }

    private static func isValid(_ data: Data) -> Bool {
        (try? JSONSerialization.jsonObject(with: data)) is [String: String]
    }
}

enum Haptics {
    /// The page speaks navigator.vibrate patterns (js/audio.js): one short pulse is a tap, a long one a mistake,
    /// several a success.
    static func play(_ pattern: [Double]) {
        guard let first = pattern.first else { return }
        if pattern.count > 1 {
            UINotificationFeedbackGenerator().notificationOccurred(.success)
        } else if first >= 40 {
            UINotificationFeedbackGenerator().notificationOccurred(.error)
        } else {
            UIImpactFeedbackGenerator(style: first >= 15 ? .medium : .light).impactOccurred()
        }
    }
}
