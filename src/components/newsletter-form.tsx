"use client";

import { useState, type FormEvent } from "react";

/** UI only for now: nothing is sent or stored until a newsletter provider is connected. */
export function NewsletterForm() {
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
  }

  if (submitted) {
    return (
      <p role="status" className="text-body">
        Thank you. You&rsquo;ll hear from us soon.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
      <label htmlFor="newsletter-email" className="sr-only">
        Email address
      </label>
      <input
        id="newsletter-email"
        type="email"
        name="email"
        required
        autoComplete="email"
        placeholder="Email address"
        className="field sm:flex-1"
      />
      <button type="submit" className="btn btn-inverse">
        Subscribe
      </button>
    </form>
  );
}
