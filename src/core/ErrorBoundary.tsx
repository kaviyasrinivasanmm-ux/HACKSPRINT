import React from 'react';
import { AlertTriangle, Home, RefreshCw } from 'lucide-react';
import { Button, Card } from '@/shared/components/ui';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-bg-primary p-4">
          <Card className="max-w-md w-full text-center" padding="lg">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-semantic-danger-bg text-semantic-danger">
              <AlertTriangle className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-bold text-text-primary">Something went wrong</h1>
            <p className="mt-2 text-sm text-text-secondary">
              We encountered an unexpected issue while displaying this page. Your saved drafts and account data remain safe.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button
                variant="primary"
                onClick={() => this.setState({ hasError: false })}
                leftIcon={<RefreshCw className="h-4 w-4" />}
              >
                Try again
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  this.setState({ hasError: false });
                  window.location.href = '/home';
                }}
                leftIcon={<Home className="h-4 w-4" />}
              >
                Go home
              </Button>
            </div>
          </Card>
        </div>
      );
    }
    return this.props.children;
  }
}

