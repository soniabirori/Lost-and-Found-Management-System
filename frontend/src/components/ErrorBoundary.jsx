import { Component } from 'react'
import { Link } from 'react-router-dom'

// If a page crashes, show a friendly message instead of a blank screen.
export default class ErrorBoundary extends Component {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error, info) {
    console.error('Page crashed:', error, info)
  }

  componentDidUpdate(previous) {
    // Moving to another page clears the error
    if (previous.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false })
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="empty big" role="alert">
          <h1>Something went wrong</h1>
          <p>This page had a problem. Please try again.</p>
          <button className="btn btn-light" onClick={() => this.setState({ hasError: false })}>Try again</button>{' '}
          <Link to="/" className="btn btn-primary">Go home</Link>
        </div>
      )
    }
    return this.props.children
  }
}
