export type QuestionOptionSeed = {
  code: string;
  text: string;
  correct?: boolean;
};

export type QuestionSeed = {
  code: string;
  text: string;
  type: "SINGLE_CHOICE" | "MULTIPLE_CHOICE" | "NUMERICAL";
  difficulty: "EASY" | "MEDIUM" | "HARD";
  subject: string;
  topicSlug: string;
  options: QuestionOptionSeed[];
  numericalAnswer?: string;
  explanation: string;
  sourceType: "SEED" | "PREVIOUS_YEAR" | "ADMIN_CREATED";
  sourceYear?: number;
  tags: string[];
};
