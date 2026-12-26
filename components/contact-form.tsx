'use client';

import React, { useState } from 'react';
import { CheckCircle2, Send } from 'lucide-react';

interface ContactFormProps {
  defaultTopic?: string;
  submitLabel?: string;
}

export function ContactForm({
  defaultTopic = 'General Inquiry',
  submitLabel = 'Send message',
}: ContactFormProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState(defaultTopic);
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setSubmitted(true);
  }

  if (submitted) {
    return (
      <div className="bg-[#f4fbf1] border border-[#b8dfa8] rounded-[4px] p-6 text-center">
        <CheckCircle2 className="w-8 h-8 text-[#4c9a2a] mx-auto mb-2" />
        <h2 className="text-[17px] font-bold text-[#1a1a1a] mb-1">
          Message received
        </h2>
        <p className="text-[13.5px] text-[#444] mb-4">
          Thank you, {name}. Our editorial team will reply to {email} regarding &ldquo;{topic}&rdquo; within two business days.
        </p>
        <button
          type="button"
          onClick={() => {
            setName('');
            setEmail('');
            setMessage('');
            setSubmitted(false);
          }}
          className="px-4 py-2 text-[13px] font-semibold bg-[#b87b07] hover:bg-[#966305] text-white rounded-[3px] cursor-pointer"
        >
          Send another message
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-[#f7f7f7] border border-[#e5e5e5] rounded-[4px] p-5 sm:p-6 space-y-4"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="contact-name"
            className="block text-[13px] font-semibold text-[#1a1a1a] mb-1.5"
          >
            Your name
          </label>
          <input
            id="contact-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Alex Rivera"
            className="w-full h-[40px] px-3 text-[14px] bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07]"
          />
        </div>
        <div>
          <label
            htmlFor="contact-email"
            className="block text-[13px] font-semibold text-[#1a1a1a] mb-1.5"
          >
            Email address
          </label>
          <input
            id="contact-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="alex@example.com"
            className="w-full h-[40px] px-3 text-[14px] bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07]"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="contact-topic"
          className="block text-[13px] font-semibold text-[#1a1a1a] mb-1.5"
        >
          Topic
        </label>
        <select
          id="contact-topic"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          className="w-full h-[40px] px-3 text-[14px] bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07]"
        >
          <option value="General Inquiry">General Inquiry</option>
          <option value="Submit a Video">Submit a Video</option>
          <option value="Creator Partnership">Creator Partnership</option>
          <option value="Advertising">Advertising &amp; Sponsorship</option>
          <option value="Technical Support">Technical Support</option>
        </select>
      </div>

      <div>
        <label
          htmlFor="contact-message"
          className="block text-[13px] font-semibold text-[#1a1a1a] mb-1.5"
        >
          Message
        </label>
        <textarea
          id="contact-message"
          rows={5}
          required
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Tell us about your inquiry or video project..."
          className="w-full p-3 text-[14px] bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07] resize-y"
        />
      </div>

      <button
        type="submit"
        className="inline-flex items-center gap-2 px-5 py-2.5 text-[13.5px] font-semibold bg-[#b87b07] hover:bg-[#966305] text-white rounded-[3px] transition-colors cursor-pointer"
      >
        <Send className="w-4 h-4" />
        {submitLabel}
      </button>
    </form>
  );
}
