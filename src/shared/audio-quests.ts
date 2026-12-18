import {audioCategories} from "./audio-categories";

// The 12 headings in the master list each introduce 10 episodes.
export const quests = {
  focus:[
    "The Art of Deep Focus","Understanding Your Attention","The Five-Minute Focus Reset",
    "Overcoming Digital Distractions","The Power of Single-Tasking","Creating Your Focus Environment",
    "Managing a Wandering Mind","Building Your Attention Span","Entering Deep Work","Your Daily Concentration Routine",
  ],
  memory:[
    "Understanding How Memory Works","The Art of Active Recall","The Power of Spaced Repetition",
    "Remember What You Read","The Memory Palace Technique","Learning Through Association",
    "Visual Memory Techniques","Remembering Numbers, Dates and Facts","Overcoming Forgetfulness","Building Your Daily Revision Routine",
  ],
  learning:[
    "Learn How to Learn","The Feynman Technique","Learning Through Mind Maps","The Art of Effective Note-Making",
    "Understanding vs Memorising","Learning Through Questions","Breaking Down Complex Concepts",
    "The Interleaving Technique","Learning from Your Mistakes","Discovering Your Effective Learning Methods",
  ],
  habit:[
    "The Disciplined Mind","Overcoming Procrastination","The Power of Small Habits","Building Your Morning Routine",
    "Creating a Consistent Study Routine","Discipline Beyond Motivation","Breaking Unproductive Habits",
    "Keeping Promises to Yourself","Restarting After a Break","Becoming a Consistent Learner",
  ],
  confidence:[
    "Building Self-Belief","Developing a Growth Mindset","Overcoming Self-Doubt","Think Like a TopRanker",
    "Stop Comparing Yourself","Building Academic Confidence","Overcoming the Fear of Failure",
    "Developing Constructive Self-Talk","Turning Weaknesses into Strengths","Building Your Identity as an Achiever",
  ],
  stress:[
    "Understanding Examination Stress","The Five-Minute Calm Reset","Managing Examination Anxiety",
    "Guided Breathing for Relaxation","Managing Overthinking","Handling Academic Pressure","Managing Expectations",
    "Dealing with Disappointing Results","Staying Calm Under Pressure","Creating Your Emotional Balance Routine",
  ],
  logic:[
    "The Art of Thinking Clearly","Developing Logical Reasoning","Understanding Patterns","The Art of Problem-Solving",
    "Thinking Beyond the Obvious","Developing Critical Thinking","Breaking Down Complex Problems",
    "Understanding Cause and Effect","Making Better Decisions","Balancing Speed and Accuracy",
  ],
  time:[
    "Master Your Time","The Power of Prioritisation","The Pomodoro Technique","Planning Your Perfect Study Day",
    "Identifying Time Wasters","The Art of Time Blocking","Managing Multiple Subjects","Studying While Working",
    "Managing Your Energy and Productivity","Building Your Weekly Productivity System",
  ],
  exam:[
    "Understanding the Examination Game","The Art of Attempting Questions","Managing Examination Time",
    "Mastering Multiple-Choice Questions","Managing Negative Marking","The Art of Intelligent Question Selection",
    "Learning from Mock Examinations","The Final 30-Day Preparation Strategy",
    "The Final Seven-Day Revision Strategy","Preparing for Examination Day",
  ],
  motivation:[
    "Discover Your Real Motivation","The Power of Persistence","When You Feel Like Giving Up",
    "Turning Failure into Feedback","Recovering from Setbacks","Staying Motivated During Long Preparation",
    "Overcoming Preparation Fatigue","Celebrating Small Victories","Developing Patience and Perseverance","One Day Closer to Your Dream",
  ],
  sleep:[
    "Understanding Sleep and Learning","Building Healthy Sleep Habits","Preparing Your Mind for Sleep",
    "The Art of Mental Relaxation","Taking Effective Study Breaks","Managing Mental Fatigue",
    "The Power of Rest and Recovery","Creating Your Evening Routine","Waking Up Ready to Learn","Rest and Recovery Before Examinations",
  ],
  growth:[
    "Discover Your Purpose","Creating Your Personal Vision","The Art of Setting Goals","Visualising Your Preparation Journey",
    "Turning Dreams into Daily Actions","Building Personal Accountability","Understanding Your Strengths and Weaknesses",
    "Measuring Your Personal Progress","Becoming Your Better Self","Designing Your TopRank Journey",
  ],
} satisfies Record<typeof audioCategories[number][0],string[]>;

export function questFor(topic:string,title:string){
  const category=audioCategories.find(c=>c[1]===topic);
  return !!category && quests[category[0]].includes(title);
}
