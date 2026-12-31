import React from "react";
import { AlertTriangle } from "lucide-react";
import { Card } from "@/components/ds/Card";
import { Button } from "@/components/ds/Button";

interface State {
  error: Error | null;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("Unhandled UI error:", error, info);
  }

  reset = () => this.setState({ error: null });

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <div className="min-h-[60vh] flex items-center justify-center p-6">
        <Card className="max-w-md w-full p-8 text-center space-y-3">
          <AlertTriangle className="w-8 h-8 text-warning mx-auto" />
          <h1 className="text-base font-medium">Something went wrong</h1>
          <p className="text-xs text-secondary leading-relaxed">
            This screen hit an unexpected error. Your data is safe — try reloading.
          </p>
          <div className="flex items-center justify-center gap-2 pt-1">
            <Button variant="secondary" onClick={this.reset}>
              Try again
            </Button>
            <Button onClick={() => window.location.reload()}>
              Reload
            </Button>
          </div>
        </Card>
      </div>
    );
  }
}
