import { render, screen } from '@testing-library/react';
import Footer from '../../Footer';

describe('Footer Component', () => {
  beforeEach(() => {
    render(<Footer />);
  });

  it('renders the footer text', () => {
    expect(screen.getByText(/Shoaib Huq - Built with Love/)).toBeInTheDocument();
  });

  it('renders social media links', () => {
    expect(screen.getByRole('link', { name: /instagram/i })).toHaveAttribute(
      'href',
      'https://www.instagram.com/cotton_shwab_/'
    );
    expect(screen.getByRole('link', { name: /github/i })).toHaveAttribute(
      'href',
      'https://github.com/shoaibhuq'
    );
  });

  it('renders social media icons', () => {
    expect(screen.getByRole('link', { name: /instagram/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /github/i })).toBeInTheDocument();
  });

  it('gives every social link an accessible name and theme colour', () => {
    const socialLinks = screen.getAllByRole('link');
    socialLinks.forEach(link => {
      expect(link).toHaveAccessibleName();
      expect(link).toHaveClass('text-ink-soft');
    });
  });
});