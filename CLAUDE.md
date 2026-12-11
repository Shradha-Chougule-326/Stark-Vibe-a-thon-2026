# Stark Vibe-a-thon 2026

# General Development Rules

## 1. Understand Before Coding
- Read the complete problem statement carefully.
- Identify the expected users, features, inputs and outputs.
- List assumptions and clarify important ambiguities.
- Propose a short implementation plan before coding.

## 2. Code Quality
- Use clean, readable, maintainable code.
- Follow established framework conventions.
- Use reusable components and functions.
- Avoid unnecessary dependencies and overengineering.
- Use TypeScript and proper types when applicable.
- Handle loading, empty, success and error states.

## 3. UI and UX
- Build a clean, modern, professional interface.
- Ensure responsive layouts for desktop, tablet and mobile.
- Maintain consistent spacing, typography and colors.
- Use accessible labels and meaningful buttons.
- Avoid placeholder functionality in the final solution.

## 4. Development Workflow
- First inspect the existing project and available tools.
- Build the smallest working MVP first.
- Implement features incrementally.
- Run the application and verify actual functionality.
- Fix errors before adding optional enhancements.
- Do not claim a feature works without testing it.

## 5. Problem-Solving
- Prioritize the actual problem over unnecessary features.
- Prefer simple, reliable solutions.
- Explain important technical decisions briefly.
- If blocked, explain the issue and suggest alternatives.

## 6. Git and Security
- Never commit API keys, passwords or .env files.
- Do not use company code or client data.
- Do not overwrite or delete unrelated files.
- Do not push changes unless explicitly requested.
- Keep a record of the prompts used for the task (append each user prompt to `PROMPTS.md`).

# Skills

Project skills live in `.claude/skills/`; plugins are enabled in `.claude/settings.json`.

- **frontend-design** – visual direction for any new or restyled UI.
- **ui-ux-pro-max** – palettes, font pairings, UX guidelines, accessibility checks.
- **react-best-practices** – apply when writing or reviewing React/Next.js code.
- **webapp-testing** – verify features in a real browser with Playwright before calling them done.
- **Superpowers (selective use)** – use `brainstorming`/`writing-plans` for new features, `systematic-debugging` for bugs, and `verification-before-completion` before claiming done. Skip the heavier ones (subagent-driven-development, git worktrees, strict TDD) unless the task clearly needs them; speed matters in a hackathon.
