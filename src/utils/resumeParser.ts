import type { ResumeData, WorkExperience, Education, Project, SkillCategory } from "../types.js";
import { ResumeDataSchema } from "../schemas.js";

/**
 * Normalizes any arbitrary object into a valid ResumeData conforming strictly to ResumeDataSchema.
 * Guarantees that every list item has an ID and that arrays/booleans are safely typed.
 */
export function normalizeResumeData(input: any): ResumeData {
  const safe = input && typeof input === "object" ? input : {};
  const personalInfo = safe.personalInfo && typeof safe.personalInfo === "object" ? safe.personalInfo : {};

  // Normalize Work Experience
  const rawExp = Array.isArray(safe.workExperience) ? safe.workExperience : [];
  const normalizedExp: WorkExperience[] = rawExp.map((exp: any, index: number) => {
    let desc: string[] = [];
    if (Array.isArray(exp?.description)) {
      desc = exp.description.map((d: any) => String(d || "").trim()).filter(Boolean);
    } else if (typeof exp?.description === "string" && exp.description.trim()) {
      desc = exp.description
        .split(/\n|•|\*|-/)
        .map((s: string) => s.trim())
        .filter(Boolean);
    }

    const current = Boolean(
      exp?.current ||
      (typeof exp?.endDate === "string" && /present|current/i.test(exp.endDate))
    );

    return {
      id: String(exp?.id || `exp-${Date.now()}-${index}`),
      company: String(exp?.company || "").trim(),
      position: String(exp?.position || exp?.role || exp?.title || "").trim(),
      location: String(exp?.location || "").trim(),
      startDate: String(exp?.startDate || "").trim(),
      endDate: current ? "Present" : String(exp?.endDate || "").trim(),
      current,
      description: desc,
    };
  });

  // Normalize Education
  const rawEdu = Array.isArray(safe.education) ? safe.education : [];
  const normalizedEdu: Education[] = rawEdu.map((edu: any, index: number) => {
    const current = Boolean(
      edu?.current ||
      (typeof edu?.endDate === "string" && /present|current/i.test(edu.endDate))
    );

    return {
      id: String(edu?.id || `edu-${Date.now()}-${index}`),
      institution: String(edu?.institution || edu?.school || edu?.university || "").trim(),
      degree: String(edu?.degree || "").trim(),
      fieldOfStudy: String(edu?.fieldOfStudy || edu?.major || "").trim(),
      location: String(edu?.location || "").trim(),
      startDate: String(edu?.startDate || "").trim(),
      endDate: String(edu?.endDate || "").trim(),
      current,
      gpa: String(edu?.gpa || "").trim(),
    };
  });

  // Normalize Projects
  const rawProj = Array.isArray(safe.projects) ? safe.projects : [];
  const normalizedProj: Project[] = rawProj.map((proj: any, index: number) => {
    let desc: string[] = [];
    if (Array.isArray(proj?.description)) {
      desc = proj.description.map((d: any) => String(d || "").trim()).filter(Boolean);
    } else if (typeof proj?.description === "string" && proj.description.trim()) {
      desc = proj.description
        .split(/\n|•|\*|-/)
        .map((s: string) => s.trim())
        .filter(Boolean);
    }

    let techs: string[] = [];
    if (Array.isArray(proj?.technologies)) {
      techs = proj.technologies.map((t: any) => String(t || "").trim()).filter(Boolean);
    } else if (typeof proj?.technologies === "string" && proj.technologies.trim()) {
      techs = proj.technologies.split(/,|\||\//).map((t: string) => t.trim()).filter(Boolean);
    }

    return {
      id: String(proj?.id || `proj-${Date.now()}-${index}`),
      title: String(proj?.title || proj?.name || "").trim(),
      role: String(proj?.role || "").trim(),
      technologies: techs,
      link: String(proj?.link || proj?.url || "").trim(),
      description: desc,
    };
  });

  // Normalize Skills (handle array of strings, object mapping, or SkillCategory[])
  let normalizedSkills: SkillCategory[] = [];
  if (Array.isArray(safe.skills)) {
    if (safe.skills.length > 0 && typeof safe.skills[0] === "string") {
      // Flat list of strings: ["React", "TypeScript", ...]
      normalizedSkills = [
        {
          id: `skill-${Date.now()}-0`,
          name: "Core Skills",
          skills: safe.skills.map((s: any) => String(s || "").trim()).filter(Boolean),
        },
      ];
    } else {
      normalizedSkills = safe.skills.map((cat: any, index: number) => {
        let skillsArr: string[] = [];
        if (Array.isArray(cat?.skills)) {
          skillsArr = cat.skills.map((s: any) => String(s || "").trim()).filter(Boolean);
        } else if (typeof cat?.skills === "string") {
          skillsArr = cat.skills.split(/,|\n/).map((s: string) => s.trim()).filter(Boolean);
        }
        return {
          id: String(cat?.id || `skill-${Date.now()}-${index}`),
          name: String(cat?.name || cat?.category || "Skills").trim(),
          skills: skillsArr,
        };
      });
    }
  } else if (safe.skills && typeof safe.skills === "object") {
    // Record<string, string[]>: { "Frontend": ["React"], ... }
    normalizedSkills = Object.entries(safe.skills).map(([name, val], index) => {
      let skillsArr: string[] = [];
      if (Array.isArray(val)) {
        skillsArr = val.map((s: any) => String(s || "").trim()).filter(Boolean);
      } else if (typeof val === "string") {
        skillsArr = val.split(/,|\n/).map((s: string) => s.trim()).filter(Boolean);
      }
      return {
        id: `skill-${Date.now()}-${index}`,
        name: name.trim() || "Skills",
        skills: skillsArr,
      };
    });
  }

  // Normalize Languages
  const languages = Array.isArray(safe.languages)
    ? safe.languages.map((l: any) => String(l || "").trim()).filter(Boolean)
    : [];

  // Normalize Certifications
  const certifications = Array.isArray(safe.certifications)
    ? safe.certifications.map((c: any) => String(c || "").trim()).filter(Boolean)
    : [];

  // Normalize Custom Section
  const customSection = {
    title: String(safe.customSection?.title || "Custom Achievements").trim(),
    content: String(safe.customSection?.content || "").trim(),
    show: Boolean(safe.customSection?.show),
  };

  const candidate: ResumeData = {
    schemaVersion: "2.0",
    personalInfo: {
      fullName: String(personalInfo.fullName || "").trim(),
      jobTitle: String(personalInfo.jobTitle || "").trim(),
      email: String(personalInfo.email || "").trim(),
      phone: String(personalInfo.phone || "").trim(),
      location: String(personalInfo.location || "").trim(),
      website: String(personalInfo.website || "").trim(),
      linkedin: String(personalInfo.linkedin || "").trim(),
      github: String(personalInfo.github || "").trim(),
    },
    summary: String(safe.summary || "").trim(),
    workExperience: normalizedExp,
    education: normalizedEdu,
    projects: normalizedProj,
    skills: normalizedSkills,
    languages,
    certifications,
    customSection,
  };

  return ResumeDataSchema.parse(candidate);
}

/**
 * Deterministic heuristic / regex resume parser that extracts structured resume data from plain text.
 * Runs completely offline without any AI or external dependency.
 */
export function parseResumeText(rawText: string): ResumeData {
  if (!rawText || !rawText.trim()) {
    return normalizeResumeData({});
  }

  const lines = rawText.split(/\r?\n/).map((line) => line.trim());
  const nonBlankLines = lines.filter(Boolean);

  // 1. Extract contact details
  const emailMatch = rawText.match(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/);
  const email = emailMatch ? emailMatch[0] : "";

  const phonePrefixMatch = rawText.match(/(?:phone|mobile|tel|cell)?[:\s]*((?:\+\d{1,3}[-.\s]*)?(?:\(?\d{2,4}\)?[-.\s]*)?\d{3,4}[-.\s]*\d{3,4})\b/i);
  let phone = "";
  if (phonePrefixMatch && phonePrefixMatch[1]) {
    phone = phonePrefixMatch[1].trim();
  } else {
    const fallbackPhone = rawText.match(/(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/);
    phone = fallbackPhone ? fallbackPhone[0].trim() : "";
  }

  const linkedinMatch = rawText.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/([a-zA-Z0-9_\-%]+)/i);
  const linkedin = linkedinMatch ? linkedinMatch[0] : "";

  const githubMatch = rawText.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/([a-zA-Z0-9_\-%]+)/i);
  const github = githubMatch ? githubMatch[0] : "";

  const websiteMatch = rawText.match(/(?:https?:\/\/)(?:www\.)?(?!linkedin\.com|github\.com)[a-zA-Z0-9_\-.]+\.[a-zA-Z]{2,}(?:\/[^\s,]*)?/i);
  const website = websiteMatch ? websiteMatch[0] : "";

  // Location match
  let location = "";
  const locationRegex = /(?:Location|Address)?:\s*([A-Za-z\s]+,\s*[A-Za-z]{2,}(?:\s+\d{5})?)/i;
  const locMatch = rawText.match(locationRegex);
  if (locMatch && locMatch[1]) {
    location = locMatch[1].trim();
  } else {
    // Look for common City, State/Country in the first 8 lines
    for (let i = 0; i < Math.min(8, nonBlankLines.length); i++) {
      const line = nonBlankLines[i];
      const cityState = line.match(/\b([A-Z][a-zA-Z\s]+,\s*(?:[A-Z]{2}|[A-Z][a-zA-Z]+))\b/);
      if (cityState && !cityState[0].includes("University") && !cityState[0].includes("College")) {
        location = cityState[0].trim();
        break;
      }
    }
  }

  // Name extraction: first line that doesn't look like contact info or a heading
  let fullName = "";
  for (let i = 0; i < Math.min(5, nonBlankLines.length); i++) {
    const line = nonBlankLines[i];
    if (
      !line.includes("@") &&
      !line.includes("http") &&
      !line.includes("github.com") &&
      !line.includes("linkedin.com") &&
      !/^\+?\d/.test(line) &&
      !/resume|curriculum\s+vitae|cv/i.test(line) &&
      line.length > 2 &&
      line.length < 50
    ) {
      // Clean up separators if any
      fullName = line.split(/\||•|—|-/)[0].trim();
      break;
    }
  }

  // Job title extraction (usually line right under name or line containing developer/engineer/manager/etc.)
  let jobTitle = "";
  for (let i = 0; i < Math.min(6, nonBlankLines.length); i++) {
    const line = nonBlankLines[i];
    if (line !== fullName && /(?:developer|engineer|manager|designer|architect|lead|analyst|consultant|specialist|intern|scientist|administrator)/i.test(line)) {
      if (!line.includes("@") && !line.includes("http")) {
        jobTitle = line.split(/\||•|—|-/)[0].trim();
        break;
      }
    }
  }

  // 2. Identify sections
  interface SectionBlock {
    type: "summary" | "experience" | "education" | "skills" | "projects" | "certifications" | "languages" | "other";
    lines: string[];
  }

  const sectionHeaders: { type: SectionBlock["type"]; regex: RegExp }[] = [
    { type: "summary", regex: /^(?:professional\s+)?(?:summary|profile|about(?:\s+me)?|objective)\b/i },
    { type: "experience", regex: /^(?:work|professional|employment)\s+experience\b|^experience\b|^employment(?:\s+history)?\b/i },
    { type: "education", regex: /^(?:education|academic(?:\s+background)?|qualifications)\b/i },
    { type: "skills", regex: /^(?:technical\s+|core\s+)?skills\b|^technologies\b|^competencies\b|^tech\s+stack\b/i },
    { type: "projects", regex: /^(?:key\s+|personal\s+)?projects\b/i },
    { type: "certifications", regex: /^certifications?\b|^licenses?\b|^credentials?\b/i },
    { type: "languages", regex: /^languages?\b/i },
  ];

  const sections: SectionBlock[] = [];
  let currentSection: SectionBlock = { type: "other", lines: [] };

  for (const line of lines) {
    if (!line) {
      if (currentSection.lines.length > 0) {
        currentSection.lines.push("");
      }
      continue;
    }

    const matchedHeader = sectionHeaders.find((h) => h.regex.test(line));
    if (matchedHeader) {
      if (currentSection.lines.length > 0) {
        sections.push(currentSection);
      }
      currentSection = { type: matchedHeader.type, lines: [] };
    } else {
      currentSection.lines.push(line);
    }
  }
  if (currentSection.lines.length > 0) {
    sections.push(currentSection);
  }

  // 3. Process Summary
  let summary = "";
  const summarySec = sections.find((s) => s.type === "summary");
  if (summarySec) {
    summary = summarySec.lines.filter(Boolean).join(" ").trim();
  }

  // 4. Process Work Experience
  const expSec = sections.find((s) => s.type === "experience");
  const workExperience: WorkExperience[] = [];

  if (expSec) {
    const dateRegex = /(?:(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+)?\d{4}\s*(?:-|–|to)\s*(?:(?:(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+)?\d{4}|present|current)/i;
    let currentExp: Partial<WorkExperience> | null = null;
    let bullets: string[] = [];

    const flushExp = () => {
      if (currentExp && (currentExp.company || currentExp.position)) {
        workExperience.push({
          id: `exp-${Date.now()}-${workExperience.length}`,
          company: currentExp.company || "Company",
          position: currentExp.position || "Role",
          location: currentExp.location || "",
          startDate: currentExp.startDate || "",
          endDate: currentExp.endDate || "Present",
          current: Boolean(currentExp.current),
          description: bullets,
        });
      }
      currentExp = null;
      bullets = [];
    };

    for (const rawLine of expSec.lines) {
      const line = rawLine.trim();
      if (!line) continue;

      const hasDate = dateRegex.test(line);
      const isBullet = /^[-•*–+]\s+/.test(line) || /^\d+\.\s+/.test(line);

      if (hasDate && !isBullet) {
        // New experience header entry
        flushExp();
        const dateMatch = line.match(dateRegex);
        const dateStr = dateMatch ? dateMatch[0] : "";
        const parts = line.replace(dateStr, "").split(/\||–|-|,/).map((p) => p.trim()).filter(Boolean);

        const isCurrent = /present|current/i.test(dateStr);
        const dateTokens = dateStr.split(/-|–|to/).map((s) => s.trim());

        currentExp = {
          position: parts[0] || "",
          company: parts[1] || "",
          location: parts[2] || "",
          startDate: dateTokens[0] || "",
          endDate: isCurrent ? "Present" : (dateTokens[1] || ""),
          current: isCurrent,
        };
      } else if (isBullet) {
        const cleanBullet = line.replace(/^[-•*–+]\s+/, "").replace(/^\d+\.\s+/, "").trim();
        if (cleanBullet) {
          bullets.push(cleanBullet);
        }
      } else if (currentExp) {
        // If it looks like a position / company subheader
        if (!currentExp.company && line.includes("|")) {
          const parts = line.split("|").map((p) => p.trim());
          if (!currentExp.position) currentExp.position = parts[0];
          currentExp.company = parts[1] || currentExp.company;
        } else {
          bullets.push(line);
        }
      } else {
        // Start a job entry even without explicit date
        currentExp = {
          position: line.split(/\||–|-/)[0].trim(),
          company: line.split(/\||–|-/)[1]?.trim() || "",
          startDate: "",
          endDate: "Present",
          current: true,
        };
      }
    }
    flushExp();
  }

  // 5. Process Education
  const eduSec = sections.find((s) => s.type === "education");
  const education: Education[] = [];

  if (eduSec) {
    const degreeKeywords = /(?:bachelor|master|ph\.?d|b\.?s|b\.?a|b\.?tech|m\.?s|m\.?a|m\.?tech|associate|diploma|degree)/i;
    let currentEdu: Partial<Education> | null = null;

    const flushEdu = () => {
      if (currentEdu && (currentEdu.institution || currentEdu.degree)) {
        education.push({
          id: `edu-${Date.now()}-${education.length}`,
          institution: currentEdu.institution || "Institution",
          degree: currentEdu.degree || "Degree",
          fieldOfStudy: currentEdu.fieldOfStudy || "",
          location: currentEdu.location || "",
          startDate: currentEdu.startDate || "",
          endDate: currentEdu.endDate || "",
          current: Boolean(currentEdu.current),
          gpa: currentEdu.gpa || "",
        });
      }
      currentEdu = null;
    };

    for (const rawLine of eduSec.lines) {
      const line = rawLine.trim();
      if (!line) continue;

      const gpaMatch = line.match(/GPA:?\s*([0-9.]+(?:\s*\/\s*[0-9.]+)?)/i);
      const gpa = gpaMatch ? gpaMatch[1] : "";

      const yearMatch = line.match(/\b(20\d\d|19\d\d)\b(?:\s*[-–to]+\s*\b(20\d\d|present)\b)?/i);

      if (degreeKeywords.test(line) || /university|college|institute|school/i.test(line)) {
        flushEdu();
        const parts = line.split(/\||–|-|,/).map((p) => p.trim()).filter(Boolean);

        let degree = "";
        let institution = "";
        let fieldOfStudy = "";

        for (const part of parts) {
          if (/university|college|institute|school/i.test(part)) {
            institution = part;
          } else if (degreeKeywords.test(part)) {
            degree = part;
          } else if (!fieldOfStudy && !yearMatch?.[0]?.includes(part)) {
            fieldOfStudy = part;
          }
        }

        currentEdu = {
          degree: degree || parts[0] || "Degree",
          institution: institution || parts[1] || "University",
          fieldOfStudy,
          startDate: yearMatch ? yearMatch[1] : "",
          endDate: yearMatch && yearMatch[2] ? yearMatch[2] : "",
          gpa,
        };
      } else if (currentEdu) {
        if (gpa && !currentEdu.gpa) currentEdu.gpa = gpa;
        if (yearMatch && !currentEdu.endDate) {
          currentEdu.startDate = yearMatch[1];
          currentEdu.endDate = yearMatch[2] || "";
        }
      }
    }
    flushEdu();
  }

  // 6. Process Skills
  const skillsSec = sections.find((s) => s.type === "skills");
  const skillCategories: SkillCategory[] = [];

  if (skillsSec) {
    for (const rawLine of skillsSec.lines) {
      const line = rawLine.trim();
      if (!line) continue;

      // Check if line is categorized like "Frontend: React, Vue, HTML"
      if (line.includes(":") && !line.startsWith("http")) {
        const [catName, skillsPart] = line.split(":", 2);
        const skills = skillsPart
          .split(/,|•|\/|\|/)
          .map((s) => s.trim())
          .filter(Boolean);

        if (skills.length > 0) {
          skillCategories.push({
            id: `skill-${Date.now()}-${skillCategories.length}`,
            name: catName.trim() || "Technical Skills",
            skills,
          });
          continue;
        }
      }

      // Or comma/bullet-separated skills
      const rawTokens = line
        .replace(/^[-•*–+]\s+/, "")
        .split(/,|•|\/|\|/)
        .map((s) => s.trim())
        .filter(Boolean);

      if (rawTokens.length > 0) {
        if (skillCategories.length === 0) {
          skillCategories.push({
            id: `skill-${Date.now()}-0`,
            name: "Core Skills",
            skills: rawTokens,
          });
        } else {
          skillCategories[0].skills.push(...rawTokens);
        }
      }
    }
  }

  // 7. Process Projects
  const projSec = sections.find((s) => s.type === "projects");
  const projects: Project[] = [];

  if (projSec) {
    let currentProj: Partial<Project> | null = null;
    let projBullets: string[] = [];

    const flushProj = () => {
      if (currentProj && currentProj.title) {
        projects.push({
          id: `proj-${Date.now()}-${projects.length}`,
          title: currentProj.title || "Project",
          role: currentProj.role || "",
          technologies: currentProj.technologies || [],
          link: currentProj.link || "",
          description: projBullets,
        });
      }
      currentProj = null;
      projBullets = [];
    };

    for (const rawLine of projSec.lines) {
      const line = rawLine.trim();
      if (!line) continue;

      const isBullet = /^[-•*–+]\s+/.test(line);
      if (isBullet) {
        projBullets.push(line.replace(/^[-•*–+]\s+/, "").trim());
      } else if (!currentProj) {
        const parts = line.split(/\||–|-/).map((p) => p.trim());
        currentProj = {
          title: parts[0] || line,
          role: parts[1] || "",
        };
      } else {
        // If line mentions tech stack
        if (/(?:tech|tools|stack|built with):/i.test(line)) {
          const techList = line.replace(/.*:/, "").split(/,|\|/).map((t) => t.trim()).filter(Boolean);
          currentProj.technologies = techList;
        } else {
          projBullets.push(line);
        }
      }
    }
    flushProj();
  }

  // 8. Process Certifications
  const certSec = sections.find((s) => s.type === "certifications");
  const certifications: string[] = [];
  if (certSec) {
    for (const line of certSec.lines) {
      const clean = line.replace(/^[-•*–+]\s+/, "").trim();
      if (clean) certifications.push(clean);
    }
  }

  // 9. Process Languages
  const langSec = sections.find((s) => s.type === "languages");
  const languages: string[] = [];
  if (langSec) {
    for (const line of langSec.lines) {
      const tokens = line.replace(/^[-•*–+]\s+/, "").split(/,|•/).map((s) => s.trim()).filter(Boolean);
      languages.push(...tokens);
    }
  }

  const result = {
    personalInfo: {
      fullName,
      jobTitle,
      email,
      phone,
      location,
      website,
      linkedin,
      github,
    },
    summary,
    workExperience,
    education,
    projects,
    skills: skillCategories,
    languages,
    certifications,
    customSection: {
      title: "Custom Achievements",
      content: "",
      show: false,
    },
  };

  return normalizeResumeData(result);
}
