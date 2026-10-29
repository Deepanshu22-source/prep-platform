import '@testing-library/jest-dom'
import { render, screen } from '@testing-library/react'
import MathText from '@/components/MathText'

describe('MathText Component', () => {
  it('renders standard text without crashing', () => {
    render(<MathText content="Hello World" />)
    expect(screen.getByText('Hello World')).toBeInTheDocument()
  })

  it('applies custom class names correctly', () => {
    const { container } = render(<MathText content="Styled text" className="text-red-500 font-bold" />)
    const div = container.querySelector('.math-content')
    expect(div).toHaveClass('text-red-500')
    expect(div).toHaveClass('font-bold')
  })
})
