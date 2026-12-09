import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import App from './App'

afterEach(() => {
  cleanup()
  window.history.replaceState(null, '', '/')
})

describe('PR Risk Radar', () => {
  it('shows an empty state first', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: 'No report yet' })).toBeInTheDocument()
  })

  it('scores the sample PR and lists the factors', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Load sample' }))
    expect(await screen.findByRole('heading', { name: 'Review focus' })).toBeInTheDocument()
    expect(screen.getByText('Possible hardcoded secret')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Copy share link' })).toBeInTheDocument()
  })

  it('shows an error for a malformed pull request link', () => {
    render(<App />)
    fireEvent.change(screen.getByLabelText('Public GitHub PR link'), { target: { value: 'https://example.com/nope' } })
    fireEvent.click(screen.getByRole('button', { name: 'Fetch' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Use a link like')
  })

  it('reports when pasted text has no file changes', async () => {
    render(<App />)
    fireEvent.change(screen.getByLabelText('Unified diff'), { target: { value: 'just some notes' } })
    fireEvent.click(screen.getByRole('button', { name: 'Score this change' }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('No file changes found'))
  })
})
