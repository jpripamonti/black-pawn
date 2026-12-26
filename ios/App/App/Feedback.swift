import AVFoundation
import MessageUI
import UIKit

/// Voice feedback for js/ui/feedback.js: records one message in the app's temporary folder, plays it, and hands it to the
/// person's own email (or to the share sheet when Mail has no account). Nothing is sent without the person pressing Send
/// there, and the recording is deleted afterwards.
@MainActor
final class Feedback: NSObject, AVAudioRecorderDelegate, AVAudioPlayerDelegate, MFMailComposeViewControllerDelegate {
    private weak var host: UIViewController?
    private let tellPage: ([String: Any]) -> Void
    private let file = FileManager.default.temporaryDirectory.appendingPathComponent("black-pawn.m4a")
    private var recorder: AVAudioRecorder?
    private var player: AVAudioPlayer?
    private var composing: CheckedContinuation<String, Never>?
    private var screenWasKeptOn = false

    init(host: UIViewController, tellPage: @escaping ([String: Any]) -> Void) {
        self.host = host
        self.tellPage = tellPage
        super.init()
        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(mustEnd), name: UIApplication.didEnterBackgroundNotification, object: nil)
        center.addObserver(self, selector: #selector(interrupted), name: AVAudioSession.interruptionNotification, object: nil)
    }

    func handle(_ body: [String: Any]) async -> [String: Any] {
        switch body["method"] as? String {
        case "status":
            let info = Bundle.main.infoDictionary
            let version = info?["CFBundleShortVersionString"] as? String ?? ""
            let build = info?["CFBundleVersion"] as? String ?? ""
            return ["mail": MFMailComposeViewController.canSendMail(), "version": "\(version) (\(build)), iOS \(UIDevice.current.systemVersion)"]
        case "record":
            return await record(limit: body["seconds"] as? Double ?? 300)
        case "stop":
            return ["seconds": finish()]
        case "play":
            return play() ? [:] : ["error": "failed"]
        case "stopPlaying":
            stopPlaying()
            return [:]
        case "discard":
            _ = finish()
            stopPlaying()
            try? FileManager.default.removeItem(at: file)
            return [:]
        case "send":
            return ["result": await compose(body)]
        case "share":
            return ["result": await share(body)]
        case "settings":
            if let url = URL(string: UIApplication.openSettingsURLString) { await UIApplication.shared.open(url) }
            return [:]
        default:
            return ["error": "unknown"]
        }
    }

    // MARK: Recording

    private func record(limit: Double) async -> [String: Any] {
        let allowed = await withCheckedContinuation { answer in
            AVAudioSession.sharedInstance().requestRecordPermission { answer.resume(returning: $0) }
        }
        guard allowed else { return ["error": "denied"] }
        _ = finish()
        stopPlaying()
        // Speech: about a quarter of a megabyte a minute.
        let settings: [String: Any] = [AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: 22050, AVNumberOfChannelsKey: 1, AVEncoderBitRateKey: 32000]
        do {
            try AVAudioSession.sharedInstance().setCategory(.playAndRecord, mode: .default, options: [.defaultToSpeaker, .allowBluetoothHFP])
            try AVAudioSession.sharedInstance().setActive(true)
            let recorder = try AVAudioRecorder(url: file, settings: settings)
            recorder.delegate = self
            guard recorder.record(forDuration: limit) else { throw CocoaError(.fileWriteUnknown) }
            self.recorder = recorder
        } catch {
            NSLog("Black Pawn: the message could not be recorded: %@", error.localizedDescription)
            releaseAudio()
            return ["error": "failed"]
        }
        screenWasKeptOn = UIApplication.shared.isIdleTimerDisabled
        UIApplication.shared.isIdleTimerDisabled = true // a locked phone would end the recording
        return [:]
    }

    /// Ends the recording, if there is one, and returns the length of the file.
    private func finish() -> Double {
        guard let recorder else { return 0 }
        self.recorder = nil
        recorder.delegate = nil
        recorder.stop()
        UIApplication.shared.isIdleTimerDisabled = screenWasKeptOn
        releaseAudio()
        return (try? AVAudioPlayer(contentsOf: file))?.duration ?? 0
    }

    /// The page did not ask for the end: it is told.
    @objc private func mustEnd() {
        guard recorder != nil else { return }
        tellPage(["type": "recorded", "seconds": finish()])
    }

    @objc nonisolated private func interrupted(_ note: Notification) {
        guard let raw = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt, raw == AVAudioSession.InterruptionType.began.rawValue else { return }
        Task { @MainActor in
            mustEnd()
            if player != nil { played() }
        }
    }

    nonisolated func audioRecorderDidFinishRecording(_ recorder: AVAudioRecorder, successfully flag: Bool) {
        Task { @MainActor in mustEnd() }
    }

    private func releaseAudio() {
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }

    // MARK: Listening

    private func play() -> Bool {
        guard recorder == nil else { return false }
        try? AVAudioSession.sharedInstance().setCategory(.playback)
        try? AVAudioSession.sharedInstance().setActive(true)
        player = try? AVAudioPlayer(contentsOf: file)
        player?.delegate = self
        if player?.play() == true { return true }
        stopPlaying()
        return false
    }

    private func stopPlaying() {
        guard player != nil else { return }
        player?.stop()
        player = nil
        releaseAudio()
    }

    private func played() {
        stopPlaying()
        tellPage(["type": "played"])
    }

    nonisolated func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
        Task { @MainActor in played() }
    }

    // MARK: Sending

    private func compose(_ body: [String: Any]) async -> String {
        guard composing == nil, let host, MFMailComposeViewController.canSendMail() else { return "failed" }
        let mail = MFMailComposeViewController()
        mail.mailComposeDelegate = self
        mail.setToRecipients([body["to"] as? String ?? ""])
        mail.setSubject(body["subject"] as? String ?? "")
        mail.setMessageBody(body["body"] as? String ?? "", isHTML: false)
        if body["audio"] as? Bool == true {
            guard let data = try? Data(contentsOf: file) else { return "failed" }
            mail.addAttachmentData(data, mimeType: "audio/mp4", fileName: file.lastPathComponent)
        }
        return await withCheckedContinuation { answer in
            composing = answer
            host.present(mail, animated: true)
        }
    }

    nonisolated func mailComposeController(_ controller: MFMailComposeViewController, didFinishWith result: MFMailComposeResult, error: Error?) {
        Task { @MainActor in
            controller.dismiss(animated: true)
            let answer: String
            switch result {
            case .sent: answer = "sent"
            case .saved: answer = "saved"
            case .cancelled: answer = "cancelled"
            default: answer = "failed"
            }
            composing?.resume(returning: answer)
            composing = nil
        }
    }

    private func share(_ body: [String: Any]) async -> String {
        guard let host else { return "failed" }
        var items: [Any] = [ShareText(body["body"] as? String ?? "", subject: body["subject"] as? String ?? "")]
        if body["audio"] as? Bool == true {
            guard FileManager.default.fileExists(atPath: file.path) else { return "failed" }
            items.append(file)
        }
        let sheet = UIActivityViewController(activityItems: items, applicationActivities: nil)
        return await withCheckedContinuation { answer in
            // Called once per app the person tries: with nothing chosen the sheet is closed; otherwise it may stay open.
            var pending: CheckedContinuation<String, Never>? = answer
            sheet.completionWithItemsHandler = { activity, completed, _, error in
                if activity != nil, !completed, sheet.presentingViewController != nil { return }
                // A copy is not a message on its way: the page keeps what was made.
                let kept = activity == .copyToPasteboard || activity?.rawValue.contains("SaveToFiles") == true
                pending?.resume(returning: error != nil ? "failed" : completed && !kept ? "shared" : "cancelled")
                pending = nil
            }
            host.present(sheet, animated: true)
        }
    }
}

/// The text of a shared message, with the subject an email app asks for.
private final class ShareText: NSObject, UIActivityItemSource {
    private let text: String
    private let subject: String

    init(_ text: String, subject: String) {
        self.text = text
        self.subject = subject
    }

    func activityViewControllerPlaceholderItem(_ controller: UIActivityViewController) -> Any { text }
    func activityViewController(_ controller: UIActivityViewController, itemForActivityType type: UIActivity.ActivityType?) -> Any? { text }
    func activityViewController(_ controller: UIActivityViewController, subjectForActivityType type: UIActivity.ActivityType?) -> String { subject }
}
