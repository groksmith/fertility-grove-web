/* The Help page's answers written for the prototype. They show until admins add their own
   (GET /help answers), untagged: they are real answers visitors read before signing up. */

export const HELP_FAQ: { q: string; a: string }[] = [
  {
    q: "How do I get an invite?",
    a: "Fertility Grove is invite-only during the beta. Any member can share their personal invite link from their profile, and some clinics share links with their patients. If you don't know a member, leave your email on the sign-up page and we'll write when sign-ups open.",
  },
  {
    q: "Do people see my real name?",
    a: "Not unless you choose to. You post under a handle by default. If you switch to your real name, others see your first name and last initial, like “Annie M.” Your age range, ZIP code and gender are never shown to anyone.",
  },
  {
    q: "Who can see my diagnosis and treatment?",
    a: "Only you, unless you turn on “Show my diagnosis, stage and path” in Settings. We use your answers to match you with groups and people, and we never sell health data or use ad trackers.",
  },
  {
    q: "Can my partner join?",
    a: "Yes. Invite them from your profile or the last onboarding screen. They get their own private account, and you can share appointment lists, notes and saved articles in your family space. Neither of you ever sees the other's posts or messages.",
  },
  {
    q: "What are Grove Guide credits?",
    a: "The Grove Guide answers questions from our clinician-reviewed library. Each answer uses credits. You get free credits every month on the day you signed up, and you can buy a pack if you run out. Crisis replies never cost anything.",
  },
  {
    q: "How do I delete my account?",
    a: "Go to Settings, then Delete my account. You have 14 days to change your mind by signing back in. After that your data is removed and your handle is retired. You can download all your data first.",
  },
];

/** What the community guidelines section says when the API's text can't be read. */
export const GUIDELINES_SUMMARY =
  "Be kind. Share your experience as your experience. No selling, no harassment, and no pregnancy news outside Success stories.";
