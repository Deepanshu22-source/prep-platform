"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { getExams, getSyllabusTree, createSubject, createSection } from "./actions";

export default function SyllabusManager() {
  const [exams, setExams] = useState<any[]>([]);
  const [selectedExam, setSelectedExam] = useState("");
  const [syllabus, setSyllabus] = useState<any[]>([]);
  
  const [newSubject, setNewSubject] = useState("");
  const [newSection, setNewSection] = useState({ subjectId: "", name: "" });

  useEffect(() => {
    getExams().then(data => {
      setExams(data);
      if (data.length > 0) setSelectedExam(data[0].name);
    });
  }, []);

  useEffect(() => {
    if (selectedExam) {
      loadSyllabus();
    }
  }, [selectedExam]);

  const loadSyllabus = async () => {
    const data = await getSyllabusTree(selectedExam);
    setSyllabus(data);
  };

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubject) return;
    await createSubject(selectedExam, newSubject);
    setNewSubject("");
    loadSyllabus();
  };

  const handleAddSection = async (subjectId: string) => {
    if (!newSection.name || newSection.subjectId !== subjectId) return;
    await createSection(subjectId, newSection.name);
    setNewSection({ subjectId: "", name: "" });
    loadSyllabus();
  };

  return (
    <div className="p-8 max-w-4xl mx-auto space-y-8 text-white min-h-screen">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Syllabus Manager</h1>
        <Link href="/admin" className="px-4 py-2 bg-[#27272A] rounded-lg font-medium text-sm">
          ← Back to Admin
        </Link>
      </div>

      <div className="bg-[#18181B] border border-[#27272A] p-6 rounded-2xl">
        <label className="block text-sm font-medium text-[#8E8E93] mb-2">Select Target Exam</label>
        <select 
          className="w-full bg-[#27272A] border border-[#3F3F46] rounded-lg px-4 py-3 text-white outline-none"
          value={selectedExam}
          onChange={(e) => setSelectedExam(e.target.value)}
        >
          {exams.map(ex => (
            <option key={ex.id} value={ex.name}>{ex.name}</option>
          ))}
        </select>
      </div>

      <div className="space-y-6">
        <h2 className="text-xl font-semibold">Strict Syllabus Tree</h2>
        
        {syllabus.map(sub => (
          <div key={sub.id} className="bg-[#18181B] border border-[#27272A] p-6 rounded-2xl space-y-4">
            <h3 className="text-lg font-bold text-white border-b border-[#27272A] pb-2">📚 {sub.name}</h3>
            
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {sub.sections.map((sec: any) => (
                <div key={sec.id} className="bg-[#27272A] px-3 py-2 rounded-lg text-sm text-center">
                  {sec.name}
                </div>
              ))}
              
              {/* Add Section Input */}
              <div className="flex gap-2">
                <input 
                  type="text" 
                  placeholder="New Section..."
                  className="bg-[#18181B] border border-[#3F3F46] rounded-lg px-3 py-1.5 text-sm w-full outline-none"
                  value={newSection.subjectId === sub.id ? newSection.name : ""}
                  onChange={(e) => setNewSection({ subjectId: sub.id, name: e.target.value })}
                />
                <button 
                  onClick={() => handleAddSection(sub.id)}
                  className="bg-blue-600 hover:bg-blue-700 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors"
                >
                  Add
                </button>
              </div>
            </div>
          </div>
        ))}

        {/* Add Subject Input */}
        <form onSubmit={handleAddSubject} className="bg-[#18181B] border border-dashed border-[#3F3F46] p-6 rounded-2xl flex gap-4">
          <input 
            type="text" 
            placeholder="Add New Major Subject..."
            className="flex-1 bg-[#27272A] border border-[#3F3F46] rounded-lg px-4 py-2 outline-none"
            value={newSubject}
            onChange={(e) => setNewSubject(e.target.value)}
          />
          <button type="submit" className="bg-white text-black px-6 py-2 rounded-lg font-medium hover:bg-gray-200 transition-colors">
            + Create Subject
          </button>
        </form>
      </div>
    </div>
  );
}
