import SwiftUI

struct CrossfadeCurveView: View {
    let mode: TransitionMode

    var body: some View {
        Canvas { context, size in
            let w = size.width
            let h = size.height
            let midY = h * 0.5
            let pad: CGFloat = 6

            var axis = Path()
            axis.move(to: CGPoint(x: pad, y: midY))
            axis.addLine(to: CGPoint(x: w - pad, y: midY))
            context.stroke(axis, with: .color(UlcTheme.border), lineWidth: 1)

            guard mode != .off else { return }

            let steps = 40
            var outPath = Path()
            var inPath = Path()

            for i in 0...steps {
                let t = Double(i) / Double(steps)
                let (outG, inG) = CrossfadePlanner.gains(progress: t, mode: mode)
                let x = pad + CGFloat(t) * (w - pad * 2)
                let outY = h - pad - CGFloat(outG) * (h - pad * 2)
                let inY = h - pad - CGFloat(inG) * (h - pad * 2)

                if i == 0 {
                    outPath.move(to: CGPoint(x: x, y: outY))
                    inPath.move(to: CGPoint(x: x, y: inY))
                } else {
                    outPath.addLine(to: CGPoint(x: x, y: outY))
                    inPath.addLine(to: CGPoint(x: x, y: inY))
                }
            }

            context.stroke(outPath, with: .color(AppBrand.accentPrimary), style: StrokeStyle(lineWidth: 2.2, lineCap: .round))
            context.stroke(inPath, with: .color(AppBrand.accentSecondary), style: StrokeStyle(lineWidth: 2.2, lineCap: .round))
        }
        .background(
            RoundedRectangle(cornerRadius: 8, style: .continuous)
                .fill(UlcTheme.background)
        )
    }
}
