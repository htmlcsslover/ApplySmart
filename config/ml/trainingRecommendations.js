import { normalizeText, dedupeArray } from "./textProcessor.js";
import { getDisplaySkills } from "./skillExtractor.js";
import { getCurrentStructuredResume } from "../resume/resumeStorage.js";

/**
 * Generates training recommendations based on skill gaps and career goals.
 * Uses local ML to suggest courses, certifications, workshops, and learning paths.
 * @param {object} options - Optional context (targetRole, missingSkills)
 * @returns {object} Training recommendations with categories and resources
 */
export function generateTrainingRecommendations(options = {}) {
  const structuredResume = getCurrentStructuredResume();
  if (!structuredResume) {
    return createEmptyRecommendations();
  }

  const targetRole = options.targetRole || "";
  const missingSkills = options.missingSkills || [];
  const currentSkills = getDisplaySkills(structuredResume);

  const recommendations = {
    certifications: generateCertificationRecommendations(structuredResume, targetRole, missingSkills),
    onlineCourses: generateOnlineCourseRecommendations(structuredResume, targetRole, missingSkills),
    workshops: generateWorkshopRecommendations(structuredResume, targetRole),
    learningPaths: generateLearningPaths(structuredResume, targetRole),
    books: generateBookRecommendations(structuredResume, targetRole),
    practiceProjects: generateProjectRecommendations(structuredResume, targetRole),
    existingCertifications: getExistingCertifications(structuredResume),
  };

  return recommendations;
}

/**
 * Generates certification recommendations.
 */
function generateCertificationRecommendations(structuredResume, targetRole, missingSkills) {
  const certifications = {
    "frontend developer": [
      { name: "Meta Front-End Developer Professional Certificate", provider: "Coursera", duration: "6-9 months", level: "Beginner" },
      { name: "AWS Certified Developer - Associate", provider: "AWS", duration: "2-3 months", level: "Intermediate" },
      { name: "Google UX Design Certificate", provider: "Coursera", duration: "3-6 months", level: "Beginner" },
      { name: "React - The Complete Guide", provider: "Udemy", duration: "1-2 months", level: "Intermediate" },
      { name: "TypeScript for Professionals", provider: "Pluralsight", duration: "1 month", level: "Intermediate" },
    ],
    "backend developer": [
      { name: "AWS Solutions Architect Associate", provider: "AWS", duration: "2-3 months", level: "Intermediate" },
      { name: "Google Cloud Professional Developer", provider: "Google Cloud", duration: "2-3 months", level: "Intermediate" },
      { name: "MongoDB Certified Developer", provider: "MongoDB", duration: "1-2 months", level: "Intermediate" },
      { name: "Node.js Certified Developer", provider: "OpenJS", duration: "1-2 months", level: "Intermediate" },
      { name: "Python Institute Certification", provider: "Python Institute", duration: "2-3 months", level: "Intermediate" },
    ],
    "full stack developer": [
      { name: "AWS Certified Developer - Associate", provider: "AWS", duration: "2-3 months", level: "Intermediate" },
      { name: "Google Professional Cloud Developer", provider: "Google Cloud", duration: "2-3 months", level: "Intermediate" },
      { name: "Meta Full-Stack Developer Certificate", provider: "Coursera", duration: "6-9 months", level: "Beginner" },
      { name: "MERN Stack Certification", provider: "Udemy", duration: "2-3 months", level: "Intermediate" },
      { name: "Full Stack Web Development Nanodegree", provider: "Udacity", duration: "4-6 months", level: "Intermediate" },
    ],
    "ux designer": [
      { name: "Google UX Design Professional Certificate", provider: "Coursera", duration: "3-6 months", level: "Beginner" },
      { name: "Interaction Design Foundation Certification", provider: "IxDF", duration: "6-12 months", level: "Beginner" },
      { name: "Nielsen Norman Group UX Certification", provider: "NN/g", duration: "Ongoing", level: "Advanced" },
      { name: "Figma Certified Professional", provider: "Figma", duration: "1-2 months", level: "Beginner" },
      { name: "UX Research Professional Certificate", provider: "Coursera", duration: "3-6 months", level: "Intermediate" },
    ],
    "product manager": [
      { name: "Google Project Management Certificate", provider: "Coursera", duration: "3-6 months", level: "Beginner" },
      { name: "Scrum Master Certification (CSM)", provider: "Scrum Alliance", duration: "2 days", level: "Beginner" },
      { name: "Product School Product Manager Certificate", provider: "Product School", duration: "8-10 weeks", level: "Intermediate" },
      { name: "PMI-ACP Certification", provider: "PMI", duration: "2-3 months", level: "Intermediate" },
      { name: "Certified Product Manager (CPM)", provider: "AIPMM", duration: "Self-paced", level: "Intermediate" },
    ],
    "data scientist": [
      { name: "Google Data Analytics Professional Certificate", provider: "Coursera", duration: "3-6 months", level: "Beginner" },
      { name: "IBM Data Science Professional Certificate", provider: "Coursera", duration: "6-9 months", level: "Beginner" },
      { name: "AWS Machine Learning Specialty", provider: "AWS", duration: "2-3 months", level: "Advanced" },
      { name: "TensorFlow Developer Certificate", provider: "Google", duration: "1-2 months", level: "Intermediate" },
      { name: "DataCamp Data Scientist Track", provider: "DataCamp", duration: "3-6 months", level: "Intermediate" },
    ],
    "devops engineer": [
      { name: "AWS DevOps Engineer Professional", provider: "AWS", duration: "2-3 months", level: "Advanced" },
      { name: "Google Cloud DevOps Engineer", provider: "Google Cloud", duration: "2-3 months", level: "Advanced" },
      { name: "Kubernetes Administrator (CKA)", provider: "CNCF", duration: "1-2 months", level: "Intermediate" },
      { name: "Docker Certified Associate", provider: "Docker", duration: "1 month", level: "Beginner" },
      { name: "Terraform Associate Certification", provider: "HashiCorp", duration: "1-2 months", level: "Intermediate" },
    ],
  };

  const target = normalizeText(targetRole).toLowerCase();
  let recs = [];

  for (const [key, value] of Object.entries(certifications)) {
    if (target.includes(key)) {
      recs = value;
      break;
    }
  }

  // Filter out certifications user already has
  const existingCerts = structuredResume.education?.certifications || [];
  const filtered = recs.filter(cert =>
    !existingCerts.some(ec => normalizeText(ec).includes(normalize(cert.name)))
  );

  return filtered.slice(0, 6);
}

/**
 * Generates online course recommendations.
 */
function generateOnlineCourseRecommendations(structuredResume, targetRole, missingSkills) {
  const courses = {
    "frontend developer": [
      { name: "JavaScript - The Complete Guide", provider: "Udemy", duration: "40 hours", rating: "4.8" },
      { name: "React - The Complete Guide", provider: "Udemy", duration: "48 hours", rating: "4.8" },
      { name: "Modern JavaScript (ES6+)", provider: "freeCodeCamp", duration: "30 hours", rating: "4.9" },
      { name: "CSS - The Complete Guide", provider: "Udemy", duration: "25 hours", rating: "4.7" },
      { name: "TypeScript for JavaScript Developers", provider: "Pluralsight", duration: "5 hours", rating: "4.6" },
      { name: "Next.js - The Complete Guide", provider: "Udemy", duration: "35 hours", rating: "4.8" },
    ],
    "backend developer": [
      { name: "Node.js - The Complete Guide", provider: "Udemy", duration: "40 hours", rating: "4.8" },
      { name: "Python for Everybody", provider: "Coursera", duration: "20 hours", rating: "4.8" },
      { name: "Database Design and SQL", provider: "Coursera", duration: "15 hours", rating: "4.7" },
      { name: "RESTful API Development", provider: "Pluralsight", duration: "8 hours", rating: "4.6" },
      { name: "AWS Fundamentals", provider: "AWS Training", duration: "10 hours", rating: "4.7" },
      { name: "Docker Mastery", provider: "Udemy", duration: "12 hours", rating: "4.8" },
    ],
    "full stack developer": [
      { name: "The Web Developer Bootcamp", provider: "Udemy", duration: "60 hours", rating: "4.7" },
      { name: "MERN Stack Full Course", provider: "freeCodeCamp", duration: "20 hours", rating: "4.9" },
      { name: "Full Stack JavaScript", provider: "Coursera", duration: "40 hours", rating: "4.6" },
      { name: "Database Design and SQL", provider: "Coursera", duration: "15 hours", rating: "4.7" },
      { name: "API Development with Node.js", provider: "Pluralsight", duration: "10 hours", rating: "4.6" },
      { name: "DevOps for Developers", provider: "Udemy", duration: "15 hours", rating: "4.7" },
    ],
    "ux designer": [
      { name: "Google UX Design Professional Certificate", provider: "Coursera", duration: "40 hours", rating: "4.8" },
      { name: "Figma - UI/UX Design Essentials", provider: "Udemy", duration: "12 hours", rating: "4.8" },
      { name: "User Research Methods", provider: "Coursera", duration: "15 hours", rating: "4.7" },
      { name: "Design Thinking", provider: "IDEO U", duration: "8 hours", rating: "4.8" },
      { name: "Prototyping in Figma", provider: "Figma", duration: "5 hours", rating: "4.7" },
      { name: "Information Architecture", provider: "Nielsen Norman Group", duration: "6 hours", rating: "4.8" },
    ],
    "product manager": [
      { name: "Google Project Management Certificate", provider: "Coursera", duration: "40 hours", rating: "4.8" },
      { name: "Digital Product Management", provider: "Coursera", duration: "20 hours", rating: "4.7" },
      { name: "Product Strategy", provider: "Coursera", duration: "15 hours", rating: "4.6" },
      { name: "Agile with Atlassian Jira", provider: "Coursera", duration: "10 hours", rating: "4.7" },
      { name: "User Research for Product Managers", provider: "Udemy", duration: "8 hours", rating: "4.6" },
      { name: "Data Analysis for Product", provider: "Coursera", duration: "15 hours", rating: "4.7" },
    ],
    "data scientist": [
      { name: "Python for Data Science", provider: "IBM", duration: "20 hours", rating: "4.7" },
      { name: "Machine Learning Specialization", provider: "Coursera", duration: "40 hours", rating: "4.9" },
      { name: "Data Analysis with Python", provider: "IBM", duration: "15 hours", rating: "4.7" },
      { name: "SQL for Data Science", provider: "Coursera", duration: "12 hours", rating: "4.8" },
      { name: "Deep Learning Specialization", provider: "Coursera", duration: "50 hours", rating: "4.9" },
      { name: "Data Visualization with Tableau", provider: "Coursera", duration: "10 hours", rating: "4.7" },
    ],
    "devops engineer": [
      { name: "Docker Mastery", provider: "Udemy", duration: "12 hours", rating: "4.8" },
      { name: "Kubernetes for the Absolute Beginners", provider: "Udemy", duration: "15 hours", rating: "4.7" },
      { name: "AWS Certified Cloud Practitioner", provider: "Udemy", duration: "10 hours", rating: "4.8" },
      { name: "CI/CD with GitHub Actions", provider: "Udemy", duration: "8 hours", rating: "4.7" },
      { name: "Terraform: Up & Running", provider: "Udemy", duration: "10 hours", rating: "4.7" },
      { name: "Linux for DevOps", provider: "Coursera", duration: "15 hours", rating: "4.6" },
    ],
  };

  const target = normalizeText(targetRole).toLowerCase();
  let recs = [];

  for (const [key, value] of Object.entries(courses)) {
    if (target.includes(key)) {
      recs = value;
      break;
    }
  }

  return recs.slice(0, 6);
}

/**
 * Generates workshop recommendations.
 */
function generateWorkshopRecommendations(structuredResume, targetRole) {
  const workshops = {
    "frontend developer": [
      { name: "React Advanced Patterns Workshop", provider: "React Training", duration: "2 days", format: "Online" },
      { name: "CSS Grid & Flexbox Workshop", provider: "CSS Tricks", duration: "1 day", format: "Online" },
      { name: "JavaScript Performance Workshop", provider: "Frontend Masters", duration: "1 day", format: "Online" },
      { name: "Web Accessibility Workshop", provider: "A11Y Project", duration: "1 day", format: "Online" },
    ],
    "backend developer": [
      { name: "Microservices Architecture Workshop", provider: "O'Reilly", duration: "2 days", format: "Online" },
      { name: "Database Design Workshop", provider: "Percona", duration: "1 day", format: "Online" },
      { name: "API Security Workshop", provider: "OWASP", duration: "1 day", format: "Online" },
      { name: "Cloud Migration Workshop", provider: "AWS/GCP", duration: "2 days", format: "Online" },
    ],
    "full stack developer": [
      { name: "Full Stack Architecture Workshop", provider: "O'Reilly", duration: "2 days", format: "Online" },
      { name: "DevOps for Developers Workshop", provider: "DevOps Institute", duration: "1 day", format: "Online" },
      { name: "System Design Workshop", provider: "System Design", duration: "2 days", format: "Online" },
      { name: "Authentication & Security Workshop", provider: "OWASP", duration: "1 day", format: "Online" },
    ],
    "ux designer": [
      { name: "Design Thinking Workshop", provider: "IDEO U", duration: "2 days", format: "Online" },
      { name: "User Research Workshop", provider: "NN/g", duration: "1 day", format: "Online" },
      { name: "Design Systems Workshop", provider: "Design Systems", duration: "1 day", format: "Online" },
      { name: "Service Design Workshop", provider: "Service Design", duration: "2 days", format: "Online" },
    ],
    "product manager": [
      { name: "Product Strategy Workshop", provider: "Product School", duration: "1 day", format: "Online" },
      { name: "Agile Workshop", provider: "Scrum Alliance", duration: "1 day", format: "Online" },
      { name: "User Research for PMs Workshop", provider: "Product School", duration: "1 day", format: "Online" },
      { name: "Go-to-Market Strategy Workshop", provider: "Product School", duration: "1 day", format: "Online" },
    ],
    "data scientist": [
      { name: "Machine Learning Workshop", provider: "Google AI", duration: "2 days", format: "Online" },
      { name: "Data Visualization Workshop", provider: "Tableau", duration: "1 day", format: "Online" },
      { name: "Big Data Workshop", provider: "Cloudera", duration: "2 days", format: "Online" },
      { name: "Deep Learning Workshop", provider: "TensorFlow", duration: "2 days", format: "Online" },
    ],
    "devops engineer": [
      { name: "Kubernetes Workshop", provider: "CNCF", duration: "2 days", format: "Online" },
      { name: "CI/CD Pipeline Workshop", provider: "GitHub", duration: "1 day", format: "Online" },
      { name: "Infrastructure as Code Workshop", provider: "HashiCorp", duration: "1 day", format: "Online" },
      { name: "Cloud Security Workshop", provider: "AWS/GCP", duration: "1 day", format: "Online" },
    ],
  };

  const target = normalizeText(targetRole).toLowerCase();
  let recs = [];

  for (const [key, value] of Object.entries(workshops)) {
    if (target.includes(key)) {
      recs = value;
      break;
    }
  }

  return recs.slice(0, 4);
}

/**
 * Generates learning paths.
 */
function generateLearningPaths(structuredResume, targetRole) {
  const paths = {
    "frontend developer": [
      {
        name: "Frontend Developer Career Path",
        provider: "freeCodeCamp",
        duration: "300 hours",
        modules: ["HTML/CSS", "JavaScript", "React", "Testing", "Performance"]
      },
      {
        name: "Frontend Masters Path",
        provider: "Frontend Masters",
        duration: "200 hours",
        modules: ["JavaScript", "React", "TypeScript", "CSS", "Accessibility"]
      },
    ],
    "backend developer": [
      {
        name: "Backend Developer Path",
        provider: "Codecademy",
        duration: "250 hours",
        modules: ["Node.js", "Databases", "APIs", "Cloud", "Security"]
      },
      {
        name: "Python Developer Path",
        provider: "DataCamp",
        duration: "200 hours",
        modules: ["Python", "SQL", "APIs", "Data Science"]
      },
    ],
    "full stack developer": [
      {
        name: "Full Stack Engineer Path",
        provider: "Codecademy",
        duration: "350 hours",
        modules: ["Frontend", "Backend", "Databases", "DevOps", "Security"]
      },
      {
        name: "MERN Stack Path",
        provider: "Udemy",
        duration: "150 hours",
        modules: ["MongoDB", "Express", "React", "Node.js"]
      },
    ],
    "ux designer": [
      {
        name: "UX Design Career Path",
        provider: "Coursera",
        duration: "200 hours",
        modules: ["Foundations", "Research", "Design", "Prototyping", "Testing"]
      },
      {
        name: "Interaction Design Path",
        provider: "IxDF",
        duration: "150 hours",
        modules: ["Design Principles", "User Research", "Prototyping"]
      },
    ],
    "product manager": [
      {
        name: "Product Management Path",
        provider: "Coursera",
        duration: "200 hours",
        modules: ["Strategy", "Research", "Analytics", "Agile", "Launch"]
      },
      {
        name: "Technical PM Path",
        provider: "Product School",
        duration: "150 hours",
        modules: ["Tech Fundamentals", "Data", "Engineering Collaboration"]
      },
    ],
    "data scientist": [
      {
        name: "Data Scientist Path",
        provider: "DataCamp",
        duration: "300 hours",
        modules: ["Python", "Statistics", "ML", "Visualization", "Big Data"]
      },
      {
        name: "Machine Learning Engineer Path",
        provider: "Coursera",
        duration: "250 hours",
        modules: ["ML Fundamentals", "Deep Learning", "MLOps", "Deployment"]
      },
    ],
    "devops engineer": [
      {
        name: "DevOps Engineer Path",
        provider: "Codecademy",
        duration: "250 hours",
        modules: ["Linux", "Docker", "CI/CD", "Cloud", "Monitoring"]
      },
      {
        name: "Cloud Engineer Path",
        provider: "AWS/GCP",
        duration: "200 hours",
        modules: ["Cloud Fundamentals", "Architecture", "Security", "Migration"]
      },
    ],
  };

  const target = normalizeText(targetRole).toLowerCase();
  let recs = [];

  for (const [key, value] of Object.entries(paths)) {
    if (target.includes(key)) {
      recs = value;
      break;
    }
  }

  return recs.slice(0, 2);
}

/**
 * Generates book recommendations.
 */
function generateBookRecommendations(structuredResume, targetRole) {
  const books = {
    "frontend developer": [
      { title: "JavaScript: The Good Parts", author: "Douglas Crockford" },
      { title: "Eloquent JavaScript", author: "Marijn Haverbeke" },
      { title: "You Don't Know JS", author: "Kyle Simpson" },
      { title: "CSS Secrets", author: "Lea Verou" },
      { title: "Learning React", author: "Alex Banks & Eve Porcello" },
    ],
    "backend developer": [
      { title: "Designing Data-Intensive Applications", author: "Martin Kleppmann" },
      { title: "Node.js Design Patterns", author: "Mario Casciaro" },
      { title: "Clean Architecture", author: "Robert C. Martin" },
      { title: "Database System Concepts", author: "Abraham Silberschatz" },
      { title: "API Design Patterns", author: "JJ Geewax" },
    ],
    "full stack developer": [
      { title: "The Pragmatic Programmer", author: "Andrew Hunt & David Thomas" },
      { title: "Clean Code", author: "Robert C. Martin" },
      { title: "Designing Data-Intensive Applications", author: "Martin Kleppmann" },
      { title: "Full Stack Development with Node.js", author: "Fernando Doglio" },
      { title: "Building Microservices", author: "Sam Newman" },
    ],
    "ux designer": [
      { title: "The Design of Everyday Things", author: "Don Norman" },
      { title: "Don't Make Me Think", author: "Steve Krug" },
      { title: "About Face", author: "Alan Cooper" },
      { title: "User Story Mapping", author: "Jeff Patton" },
      { title: "Seductive Interaction Design", author: "Stephen Anderson" },
    ],
    "product manager": [
      { title: "Inspired", author: "Marty Cagan" },
      { title: "The Lean Startup", author: "Eric Ries" },
      { title: "Hooked", author: "Nir Eyal" },
      { title: "Sprint", author: "Jake Knapp" },
      { title: "Crossing the Chasm", author: "Geoffrey Moore" },
    ],
    "data scientist": [
      { title: "Hands-On Machine Learning", author: "Aurélien Géron" },
      { title: "Python for Data Analysis", author: "Wes McKinney" },
      { title: "Data Science from Scratch", author: "Joel Grus" },
      { title: "Introduction to Statistical Learning", author: "Gareth James" },
      { title: "Deep Learning", author: "Ian Goodfellow" },
    ],
    "devops engineer": [
      { title: "The Phoenix Project", author: "Gene Kim" },
      { title: "Site Reliability Engineering", author: "Google SRE Team" },
      { title: "Docker Deep Dive", author: "Nigel Poulton" },
      { title: "Kubernetes Up & Running", author: "Brendan Burns" },
      { title: "The DevOps Handbook", author: "Gene Kim" },
    ],
  };

  const target = normalizeText(targetRole).toLowerCase();
  let recs = [];

  for (const [key, value] of Object.entries(books)) {
    if (target.includes(key)) {
      recs = value;
      break;
    }
  }

  return recs.slice(0, 5);
}

/**
 * Generates practice project recommendations.
 */
function generateProjectRecommendations(structuredResume, targetRole) {
  const projects = {
    "frontend developer": [
      { name: "Personal Portfolio Website", difficulty: "Beginner", skills: ["HTML", "CSS", "JavaScript"] },
      { name: "Todo App with React", difficulty: "Beginner", skills: ["React", "State Management"] },
      { name: "Weather Dashboard", difficulty: "Intermediate", skills: ["API Integration", "React"] },
      { name: "E-commerce Storefront", difficulty: "Intermediate", skills: ["React", "Redux", "API"] },
      { name: "Real-time Chat Application", difficulty: "Advanced", skills: ["WebSockets", "React", "Node.js"] },
      { name: "Performance Optimization Project", difficulty: "Advanced", skills: ["Performance", "Optimization"] },
    ],
    "backend developer": [
      { name: "RESTful API Server", difficulty: "Beginner", skills: ["Node.js", "Express", "Database"] },
      { name: "Authentication System", difficulty: "Intermediate", skills: ["JWT", "Security", "Database"] },
      { name: "File Upload Service", difficulty: "Intermediate", skills: ["Cloud Storage", "API", "Security"] },
      { name: "Microservices Architecture", difficulty: "Advanced", skills: ["Microservices", "Docker", "API Gateway"] },
      { name: "Real-time Data Pipeline", difficulty: "Advanced", skills: ["Streaming", "Database", "API"] },
      { name: "CI/CD Pipeline Setup", difficulty: "Advanced", skills: ["DevOps", "Automation", "Testing"] },
    ],
    "full stack developer": [
      { name: "Full Stack Blog Platform", difficulty: "Beginner", skills: ["React", "Node.js", "Database"] },
      { name: "Social Media Clone", difficulty: "Intermediate", skills: ["MERN Stack", "Authentication", "Real-time"] },
      { name: "Project Management Tool", difficulty: "Intermediate", skills: ["Full Stack", "API", "Database"] },
      { name: "E-commerce Platform", difficulty: "Advanced", skills: ["Full Stack", "Payment", "Security"] },
      { name: "Real-time Collaboration App", difficulty: "Advanced", skills: ["WebSockets", "Full Stack", "Database"] },
      { name: "Analytics Dashboard", difficulty: "Advanced", skills: ["Data Visualization", "API", "Database"] },
    ],
    "ux designer": [
      { name: "Mobile App Redesign", difficulty: "Beginner", skills: ["UI Design", "Figma"] },
      { name: "User Research Study", difficulty: "Intermediate", skills: ["User Research", "Analysis"] },
      { name: "Design System Creation", difficulty: "Intermediate", skills: ["Design Systems", "Components"] },
      { name: "E-commerce UX Audit", difficulty: "Advanced", skills: ["UX Audit", "Heuristics"] },
      { name: "Accessibility Overhaul", difficulty: "Advanced", skills: ["Accessibility", "WCAG"] },
      { name: "Service Blueprint Design", difficulty: "Advanced", skills: ["Service Design", "Blueprints"] },
    ],
    "product manager": [
      { name: "Product Requirements Document", difficulty: "Beginner", skills: ["PRD Writing", "Requirements"] },
      { name: "User Interview Study", difficulty: "Intermediate", skills: ["User Research", "Interviews"] },
      { name: "Competitive Analysis", difficulty: "Intermediate", skills: ["Analysis", "Strategy"] },
      { name: "Product Launch Plan", difficulty: "Advanced", skills: ["Launch Strategy", "Go-to-Market"] },
      { name: "Metrics Dashboard Setup", difficulty: "Advanced", skills: ["Analytics", "KPIs"] },
      { name: "Feature Prioritization Framework", difficulty: "Advanced", skills: ["Prioritization", "Strategy"] },
    ],
    "data scientist": [
      { name: "Data Cleaning Project", difficulty: "Beginner", skills: ["Python", "Pandas", "Data Cleaning"] },
      { name: "Exploratory Data Analysis", difficulty: "Intermediate", skills: ["EDA", "Visualization", "Statistics"] },
      { name: "Machine Learning Model", difficulty: "Intermediate", skills: ["ML", "Scikit-learn", "Modeling"] },
      { name: "Deep Learning Project", difficulty: "Advanced", skills: ["Deep Learning", "TensorFlow", "Neural Networks"] },
      { name: "Big Data Pipeline", difficulty: "Advanced", skills: ["Spark", "Big Data", "Pipeline"] },
      { name: "ML Model Deployment", difficulty: "Advanced", skills: ["MLOps", "Deployment", "API"] },
    ],
    "devops engineer": [
      { name: "Docker Containerization", difficulty: "Beginner", skills: ["Docker", "Containerization"] },
      { name: "CI/CD Pipeline Setup", difficulty: "Intermediate", skills: ["CI/CD", "GitHub Actions", "Testing"] },
      { name: "Infrastructure as Code", difficulty: "Intermediate", skills: ["Terraform", "Infrastructure"] },
      { name: "Kubernetes Cluster Setup", difficulty: "Advanced", skills: ["Kubernetes", "Orchestration"] },
      { name: "Monitoring System", difficulty: "Advanced", skills: ["Monitoring", "Alerting", "Prometheus"] },
      { name: "Security Hardening", difficulty: "Advanced", skills: ["Security", "Compliance", "Auditing"] },
    ],
  };

  const target = normalizeText(targetRole).toLowerCase();
  let recs = [];

  for (const [key, value] of Object.entries(projects)) {
    if (target.includes(key)) {
      recs = value;
      break;
    }
  }

  return recs.slice(0, 5);
}

/**
 * Gets existing certifications from structured resume.
 */
function getExistingCertifications(structuredResume) {
  const certifications = structuredResume.education?.certifications || [];
  
  if (certifications.length === 0) {
    return [];
  }

  return {
    title: "Certifications You Already Have",
    items: certifications.slice(0, 5)
  };
}

/**
 * Creates empty recommendations when no resume data is available.
 */
function createEmptyRecommendations() {
  return {
    certifications: [],
    onlineCourses: [],
    workshops: [],
    learningPaths: [],
    books: [],
    practiceProjects: [],
    existingCertifications: [],
  };
}
