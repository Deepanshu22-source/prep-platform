/**
 * ============================================================================
 * FILE: src/app/review/page.tsx
 * PURPOSE: The Detailed Solutions & Review Page.
 * This is where students spend the most time learning. It shows their mistakes
 * and provides AI-powered explanations and "shortcut tricks".
 * ============================================================================
 */

import React from "react";
import Link from "next/link";

export default function ReviewPage() {
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans">
      
      {/* HEADER */}
      <header className="bg-white shadow-sm border-b border-gray-200 px-6 py-4 flex justify-between items-center z-10">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Review: SSC CGL Tier 1 - Full Mock</h1>
          <p className="text-sm text-gray-500">Quantitative Aptitude</p>
        </div>
        <Link href="/results" className="px-6 py-2 bg-gray-100 text-gray-700 font-semibold rounded-lg hover:bg-gray-200 transition-colors">
          ← Back to Results
        </Link>
      </header>

      <div className="flex flex-1 overflow-hidden">
        
        {/* LEFT SIDEBAR: Question Navigator */}
        <aside className="w-80 bg-white border-r border-gray-200 flex flex-col">
          <div className="p-4 border-b border-gray-200">
            <h3 className="font-bold text-gray-900 mb-3">Filter Questions</h3>
            <div className="flex space-x-2 text-sm">
              <button className="px-3 py-1 bg-red-100 text-red-700 rounded-full font-medium border border-red-200">Incorrect (2)</button>
              <button className="px-3 py-1 bg-gray-100 text-gray-700 rounded-full font-medium">Skipped (2)</button>
            </div>
          </div>
          
          <div className="p-4 flex-1 overflow-y-auto space-y-2">
            {/* Incorrect Question Item */}
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg cursor-pointer border-l-4 border-l-red-500">
              <div className="flex justify-between items-center mb-1">
                <span className="font-bold text-gray-900">Q. 14</span>
                <span className="text-xs font-bold text-red-600">Incorrect</span>
              </div>
              <p className="text-xs text-gray-600 truncate">If a train 150 meters long crosses a pole...</p>
            </div>

            {/* Skipped Question Item */}
            <div className="p-3 hover:bg-gray-50 border border-transparent rounded-lg cursor-pointer">
              <div className="flex justify-between items-center mb-1">
                <span className="font-bold text-gray-900">Q. 17</span>
                <span className="text-xs font-bold text-gray-500">Skipped</span>
              </div>
              <p className="text-xs text-gray-600 truncate">The ratio of ages of A and B is 3:4...</p>
            </div>
          </div>
        </aside>

        {/* MAIN WORKSPACE: The Solution & Explanation */}
        <main className="flex-1 overflow-y-auto p-6 sm:p-10">
          
          <div className="max-w-3xl mx-auto">
            {/* The Question */}
            <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 mb-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold text-gray-900">Question 14</h2>
                <span className="bg-gray-100 text-gray-600 px-3 py-1 rounded-full text-xs font-bold">Time, Speed & Distance</span>
              </div>
              
              <p className="text-lg text-gray-900 font-medium mb-8 leading-relaxed">
                If a train 150 meters long crosses a pole in 15 seconds, and crosses another train of the same length traveling in the opposite direction in 12 seconds, what is the speed of the second train?
              </p>

              {/* The Options (Showing Right vs Wrong) */}
              <div className="space-y-4">
                {/* Correct Answer */}
                <div className="flex items-center p-4 border-2 border-green-500 bg-green-50 rounded-xl">
                  <span className="w-6 h-6 rounded-full bg-green-500 text-white flex items-center justify-center font-bold text-sm mr-4">✓</span>
                  <span className="text-green-900 font-bold">A) 45 km/hr (Correct Answer)</span>
                </div>

                {/* User's Wrong Answer */}
                <div className="flex items-center p-4 border-2 border-red-500 bg-red-50 rounded-xl relative">
                  <span className="w-6 h-6 rounded-full bg-red-500 text-white flex items-center justify-center font-bold text-sm mr-4">✗</span>
                  <span className="text-red-900 font-medium">B) 54 km/hr (Your Answer)</span>
                  <span className="absolute right-4 text-xs font-bold text-red-600 bg-red-100 px-2 py-1 rounded">-0.5 Marks</span>
                </div>

                <div className="flex items-center p-4 border border-gray-200 rounded-xl text-gray-500">
                  <span className="w-6 h-6 rounded-full border-2 border-gray-300 flex items-center justify-center text-sm mr-4"></span>
                  <span>C) 60 km/hr</span>
                </div>
              </div>
            </div>

            {/* AI EXPLANATION BOX (The EdTech Secret Weapon) */}
            <div className="bg-gradient-to-br from-blue-900 to-indigo-900 p-1 rounded-2xl shadow-lg">
              <div className="bg-white rounded-xl p-6 h-full">
                <div className="flex items-center mb-4 border-b border-gray-100 pb-4">
                  <span className="text-2xl mr-3">✨</span>
                  <h3 className="text-lg font-bold text-gray-900">Jev.ai Step-by-Step Solution</h3>
                </div>
                
                <div className="prose prose-blue max-w-none text-gray-700">
                  <p><strong>Step 1: Find the speed of the first train.</strong></p>
                  <p>Speed = Distance / Time<br/>
                  Speed of 1st train = 150m / 15s = <strong>10 m/s</strong>.</p>
                  
                  <p><strong>Step 2: Use Relative Speed for opposite directions.</strong></p>
                  <p>When crossing each other, total distance = 150m + 150m = 300m.<br/>
                  Time taken = 12 seconds.<br/>
                  Relative Speed = 300m / 12s = <strong>25 m/s</strong>.</p>
                  
                  <p><strong>Step 3: Calculate the speed of the second train.</strong></p>
                  <p>Relative Speed = Speed 1 + Speed 2 (since they are in opposite directions).<br/>
                  25 m/s = 10 m/s + Speed 2<br/>
                  Speed 2 = <strong>15 m/s</strong>.</p>
                  
                  <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 my-6 rounded-r-lg">
                    <p className="font-bold text-yellow-800 m-0 text-sm">💡 Jev.ai Shortcut Trick:</p>
                    <p className="text-yellow-700 mt-1 text-sm m-0">To convert m/s to km/hr, simply multiply by (18/5). <br/> 15 * (18/5) = <strong>45 km/hr</strong>. You chose 54 km/hr because you multiplied the relative speed instead of the final speed!</p>
                  </div>
                </div>
              </div>
            </div>

          </div>
        </main>
      </div>
    </div>
  );
}
