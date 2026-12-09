import { describe, it, expect } from "vitest";
import { parseResumeText, normalizeResumeData } from "../src/utils/resumeParser";
import { ResumeDataSchema } from "../src/schemas";

describe("Resume Parser & Normalizer Unit Tests", () => {
  const sampleText = `Mihir Shekhar
Email: mihir@example.com | Phone: +1-555-0192 | LinkedIn: linkedin.com/in/mihir
Location: San Francisco, CA | GitHub: github.com/mihir

OBJECTIVE
Experienced software developer looking for high-impact roles in React/Node engineering.

EXPERIENCE
Lead Software Engineer | ByteTech Corp | 2023 - Present
- Lead development of enterprise dashboard platform using React, TypeScript and Redux.
- Decreased bundle sizes by 32% by implementing lazy loading and code splitting.
- Managed and mentored a team of 4 junior frontend developers.

EDUCATION
B.S. in Computer Science | California State University | 2017 - 2021
GPA: 3.8 / 4.0

SKILLS
React, JavaScript, TypeScript, Node.js, Express, CSS, Tailwind CSS, PostgreSQL, Git, Agile Scrum`;

  it("extracts personal info, experience, education, and skills correctly from raw text", () => {
    const resume = parseResumeText(sampleText);
    expect(resume.personalInfo.fullName).toBe("Mihir Shekhar");
    expect(resume.personalInfo.email).toBe("mihir@example.com");
    expect(resume.personalInfo.phone).toBe("+1-555-0192");
    expect(resume.personalInfo.linkedin).toContain("linkedin.com/in/mihir");
    expect(resume.personalInfo.location).toBe("San Francisco, CA");
    expect(resume.summary).toContain("Experienced software developer");

    expect(resume.workExperience.length).toBeGreaterThan(0);
    expect(resume.workExperience[0].company).toContain("ByteTech");
    expect(resume.workExperience[0].position).toContain("Lead Software Engineer");
    expect(resume.workExperience[0].current).toBe(true);
    expect(resume.workExperience[0].description.length).toBe(3);

    expect(resume.education.length).toBeGreaterThan(0);
    expect(resume.education[0].degree).toContain("B.S.");
    expect(resume.education[0].institution).toContain("California State University");
    expect(resume.education[0].gpa).toBe("3.8 / 4.0");

    expect(resume.skills.length).toBeGreaterThan(0);
    expect(resume.skills[0].skills).toContain("React");
    expect(resume.skills[0].skills).toContain("TypeScript");

    // Must satisfy schema
    const validation = ResumeDataSchema.safeParse(resume);
    expect(validation.success).toBe(true);
  });

  it("normalizeResumeData handles malformed LLM outputs safely", () => {
    const malformedFromLlm = {
      personalInfo: { fullName: "Test User" },
      // LLM gave flat skills array instead of SkillCategory[]
      skills: ["React", "Python"],
      // LLM gave workExperience without IDs and string description
      workExperience: [
        {
          company: "Acme",
          position: "Dev",
          description: "Built stuff\nImproved speed",
          endDate: "present",
        },
      ],
    };

    const normalized = normalizeResumeData(malformedFromLlm);
    expect(normalized.personalInfo.fullName).toBe("Test User");
    expect(normalized.skills[0].name).toBe("Core Skills");
    expect(normalized.skills[0].skills).toEqual(["React", "Python"]);
    expect(normalized.workExperience[0].id).toBeDefined();
    expect(normalized.workExperience[0].current).toBe(true);
    expect(normalized.workExperience[0].description).toEqual(["Built stuff", "Improved speed"]);

    const validation = ResumeDataSchema.safeParse(normalized);
    expect(validation.success).toBe(true);
  });

  it("POST /api/ai/parse-resume returns HTTP 200 with structured data even when AI is unconfigured", async () => {
    const { default: app } = await import("../src/serverApp");
    const { invokeApp } = await import("./testHelper");

    const res = await invokeApp(app, {
      method: "POST",
      url: "/api/ai/parse-resume",
      body: { rawText: sampleText },
    });

    expect(res.status).toBe(200);
    expect(res.data.parsedResume).toBeDefined();
    expect(res.data.parsedResume.personalInfo.fullName).toBe("Mihir Shekhar");
    expect(res.data.parsedResume.workExperience.length).toBeGreaterThan(0);
    expect(res.data.parsedResume.skills.length).toBeGreaterThan(0);
    expect(res.data.parseMethod).toBe("heuristic");

    const validation = ResumeDataSchema.safeParse(res.data.parsedResume);
    expect(validation.success).toBe(true);
  });

  it("POST /api/ai/parse-resume returns HTTP 400 when body is empty", async () => {
    const { default: app } = await import("../src/serverApp");
    const { invokeApp } = await import("./testHelper");

    const res = await invokeApp(app, {
      method: "POST",
      url: "/api/ai/parse-resume",
      body: {},
    });

    expect(res.status).toBe(400);
    expect(res.data.error).toBeDefined();
  });
});
