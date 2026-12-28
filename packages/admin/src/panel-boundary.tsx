import { ErrorState, type Locale } from "@press/ui";
import { Component, type ErrorInfo, type ReactNode } from "react";

export class PanelBoundary extends Component<
  { locale: Locale; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // The panel shows ErrorState. Other panels keep running.
  }

  override render(): ReactNode {
    if (this.state.failed) return <ErrorState locale={this.props.locale} />;
    return this.props.children;
  }
}
