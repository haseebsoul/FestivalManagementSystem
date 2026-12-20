import { Component } from "react";

export default class AppErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error("Application rendering failed:", error, info?.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main role="alert" style={{ minHeight: "60vh", display: "grid", placeContent: "center", padding: "2rem", color: "#292b28" }}>
          <section>
            <h1>Something went wrong</h1>
            <p>The page could not be displayed. Reload the page to try again.</p>
            <button type="button" onClick={() => window.location.reload()}>Reload page</button>
          </section>
        </main>
      );
    }

    return this.props.children;
  }
}