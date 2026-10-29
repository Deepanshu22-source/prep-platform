"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Mail, Clock, MapPin, MessageSquare, CheckCircle2 } from "lucide-react";

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [category, setCategory] = useState("billing");
  const [message, setMessage] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
  };

  return (
    <div className="min-h-screen bg-black text-white selection:bg-zinc-800 selection:text-white font-sans">
      
      {/* Top Navigation */}
      <header className="border-b border-zinc-900 bg-black/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link 
            href="/" 
            className="inline-flex items-center gap-2 text-xs font-mono text-zinc-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Home</span>
          </Link>
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
            <span className="text-[11px] font-mono text-zinc-500 uppercase tracking-widest">Support Center</span>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        
        {/* Header */}
        <div className="mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-[11px] font-mono text-zinc-400 mb-4">
            <MessageSquare className="w-3.5 h-3.5 text-zinc-300" />
            <span>Student & Technical Desk</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-white mb-3">
            Contact Support
          </h1>
          <p className="text-sm text-zinc-400 max-w-2xl leading-relaxed">
            Have questions about test patterns, Pro Pass activation, or billing? Our dedicated support cell is ready to assist you.
          </p>
        </div>

        {/* 3 Contact Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-12">
          
          <div className="bg-zinc-950 border border-zinc-850 p-6 rounded-2xl flex flex-col justify-between">
            <div>
              <div className="w-8 h-8 rounded-lg bg-zinc-900 border border-zinc-850 flex items-center justify-center text-white mb-4">
                <Mail className="w-4 h-4 text-emerald-400" />
              </div>
              <h2 className="text-sm font-semibold text-white mb-1">Email Support</h2>
              <p className="text-xs text-zinc-400 leading-relaxed">For student doubts, platform feedback, and billing help.</p>
            </div>
            <a 
              href="mailto:support@prepplatform.in" 
              className="mt-6 text-xs font-mono text-zinc-200 hover:text-white underline underline-offset-4"
            >
              support@prepplatform.in
            </a>
          </div>

          <div className="bg-zinc-950 border border-zinc-850 p-6 rounded-2xl flex flex-col justify-between">
            <div>
              <div className="w-8 h-8 rounded-lg bg-zinc-900 border border-zinc-850 flex items-center justify-center text-white mb-4">
                <Clock className="w-4 h-4 text-blue-400" />
              </div>
              <h2 className="text-sm font-semibold text-white mb-1">Operating Hours</h2>
              <p className="text-xs text-zinc-400 leading-relaxed">Monday through Saturday.</p>
            </div>
            <div className="mt-6 text-xs font-mono text-zinc-300">
              <p>9:30 AM – 6:30 PM IST</p>
              <p className="text-[11px] text-zinc-500 mt-0.5">SLA: Under 24 hours</p>
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-850 p-6 rounded-2xl flex flex-col justify-between">
            <div>
              <div className="w-8 h-8 rounded-lg bg-zinc-900 border border-zinc-850 flex items-center justify-center text-white mb-4">
                <MapPin className="w-4 h-4 text-amber-400" />
              </div>
              <h2 className="text-sm font-semibold text-white mb-1">Registered Entity</h2>
              <p className="text-xs text-zinc-400 leading-relaxed">PrepPlatform Educational Technologies</p>
            </div>
            <div className="mt-6 text-xs text-zinc-400 leading-relaxed">
              <p>Connaught Place, Central Delhi</p>
              <p className="text-zinc-500">New Delhi - 110001, India</p>
            </div>
          </div>

        </div>

        {/* Interactive Query Form */}
        <div className="bg-zinc-950 border border-zinc-850 rounded-2xl p-6 sm:p-8">
          <h2 className="text-lg font-semibold text-white tracking-tight mb-1">Send a Message</h2>
          <p className="text-xs text-zinc-400 mb-6">Leave your query and our team will respond back to your email.</p>

          {submitted ? (
            <div className="p-6 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
              <h3 className="text-sm font-semibold text-white">Ticket Submitted Successfully</h3>
              <p className="text-xs text-zinc-400 max-w-sm mx-auto">
                Thank you, {name || "student"}! We have received your query regarding &quot;{category}&quot; and will respond to <span className="text-zinc-200 font-mono">{email}</span> within 24 hours.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4 max-w-xl">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1.5">
                    Your Name
                  </label>
                  <input 
                    type="text" 
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Rahul Sharma"
                    className="w-full px-3.5 py-2.5 bg-zinc-900 border border-zinc-850 rounded-xl text-xs text-zinc-100 placeholder-zinc-500 focus:border-zinc-700 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1.5">
                    Email Address
                  </label>
                  <input 
                    type="email" 
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="rahul@example.com"
                    className="w-full px-3.5 py-2.5 bg-zinc-900 border border-zinc-850 rounded-xl text-xs text-zinc-100 placeholder-zinc-500 focus:border-zinc-700 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1.5">
                  Issue Category
                </label>
                <select 
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-zinc-900 border border-zinc-850 rounded-xl text-xs text-zinc-200 outline-none"
                >
                  <option value="Pro Pass & Payment Query">Pro Pass & Payment Query</option>
                  <option value="Test Simulator / Question Bug">Test Simulator / Question Bug</option>
                  <option value="Account & Login Support">Account & Login Support</option>
                  <option value="General Inquiry / Feedback">General Inquiry / Feedback</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1.5">
                  Message Details
                </label>
                <textarea 
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Describe your issue or question in detail..."
                  className="w-full px-3.5 py-2.5 bg-zinc-900 border border-zinc-850 rounded-xl text-xs text-zinc-100 placeholder-zinc-500 focus:border-zinc-700 outline-none"
                />
              </div>

              <button 
                type="submit"
                className="px-6 py-2.5 bg-white text-black text-xs font-semibold rounded-xl hover:bg-zinc-200 transition-colors cursor-pointer shadow-sm"
              >
                Submit Ticket →
              </button>
            </form>
          )}
        </div>

      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-900 py-8 px-4 text-center text-xs text-zinc-600">
        <p>© 2026 PrepPlatform. All rights reserved.</p>
      </footer>

    </div>
  );
}
