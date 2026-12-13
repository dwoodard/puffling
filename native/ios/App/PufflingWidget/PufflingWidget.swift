import WidgetKit
import SwiftUI

// Puffling's Home Screen widget for iPhone and iPad (iOS 15+).
// The app writes the active pet into the shared App Group; this reads it and shows the pet, its name and mood.
private let appGroup = "group.com.zibblezabble.puffling"

struct PetEntry: TimelineEntry {
    let date: Date
    let name: String
    let line: String
    let image: UIImage?
}

struct PetProvider: TimelineProvider {
    func placeholder(in context: Context) -> PetEntry {
        PetEntry(date: Date(), name: "Pufflings", line: "Hi! 👋", image: nil)
    }

    func getSnapshot(in context: Context, completion: @escaping (PetEntry) -> Void) {
        completion(entry(at: Date()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<PetEntry>) -> Void) {
        let d = UserDefaults(suiteName: appGroup)
        var dates = [Date()]
        for key in ["hungryAt", "boredAt"] {
            let ms = d?.double(forKey: key) ?? 0
            let t = Date(timeIntervalSince1970: ms / 1000)
            if ms > 0 && t > Date() { dates.append(t) }   // change the mood right when the pet gets hungry or bored
        }
        let entries = dates.sorted().map { entry(at: $0) }
        completion(Timeline(entries: entries, policy: .after(Date().addingTimeInterval(3600))))
    }

    private func entry(at date: Date) -> PetEntry {
        let d = UserDefaults(suiteName: appGroup)
        let name = d?.string(forKey: "name") ?? ""
        let hungry = (d?.double(forKey: "hungryAt") ?? 0) / 1000
        let bored = (d?.double(forKey: "boredAt") ?? 0) / 1000
        let now = date.timeIntervalSince1970
        var line = d?.string(forKey: "line") ?? ""
        if hungry > 0 && now >= hungry { line = "I'm hungry! 🍎" }
        else if bored > 0 && now >= bored { line = "Come play with me! 🎾" }
        if name.isEmpty { line = "Open Pufflings to pick an egg!" }
        var image: UIImage? = nil
        if let dir = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: appGroup) {
            image = UIImage(contentsOfFile: dir.appendingPathComponent("pet.png").path)
        }
        return PetEntry(date: date, name: name.isEmpty ? "Pufflings" : name, line: line.isEmpty ? "Hi! 👋" : line, image: image)
    }
}

struct PufflingWidgetView: View {
    let entry: PetEntry
    private let ink = Color(red: 0.26, green: 0.15, blue: 0.23)
    private let cream = Color(red: 1.0, green: 0.96, blue: 0.93)

    var body: some View {
        VStack(spacing: 4) {
            if let img = entry.image {
                Image(uiImage: img).interpolation(.none).resizable().scaledToFit().frame(width: 72, height: 72)
            } else {
                Text("🥚").font(.system(size: 44))
            }
            Text(entry.name).font(.system(size: 14, weight: .bold, design: .rounded)).foregroundColor(ink).lineLimit(1)
            Text(entry.line).font(.system(size: 11, design: .rounded)).foregroundColor(ink.opacity(0.7)).multilineTextAlignment(.center).lineLimit(2)
        }
        .padding(8)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .widgetBackground(cream)
    }
}

extension View {
    @ViewBuilder func widgetBackground(_ color: Color) -> some View {
        if #available(iOS 17.0, *) {
            self.containerBackground(for: .widget) { color }
        } else {
            self.background(color)
        }
    }
}

@main
struct PufflingWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "PufflingWidget", provider: PetProvider()) { entry in
            PufflingWidgetView(entry: entry)
        }
        .configurationDisplayName("Pufflings pet")
        .description("Your pet on your Home Screen.")
        .supportedFamilies([.systemSmall])
    }
}
