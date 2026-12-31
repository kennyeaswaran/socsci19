// The AI-use survey for 1A. Draft pages for Kenny to edit (Dec 30, 2026).
//
// Phones show `short` where a label has one; the projector and spreadsheet use `label`.
//
// Each page is a grid: every item gets one answer on the same scale. Items kept
// from the 2025–26 survey carry that term's counts in the scale's order (from
// Kenny's response sheets, counted Dec 30, 2026; blank answers left out), so the
// projector can show them beside this class. New items have no "compare".
export default {
  id: 'ai-use-survey',
  title: 'How do you use AI?',
  after: 'chart',
  compare: [{ id: 's26', label: 'Spring 2026', n: 130 }, { id: 'f25', label: 'Fall 2025', n: 66 }],
  scales: {
    use: [
      { id: 'never', label: 'Never heard of it', tone: 'none' },
      { id: 'heard', label: 'Heard of but never used', short: 'Heard of it, never used', tone: 'none' },
      { id: 'few', label: 'Have used a few times', short: 'Used it a few times' },
      { id: 'used', label: 'Used to use frequently but not any more', short: 'Used to, not any more' },
      { id: 'occ', label: 'Occasionally' },
      { id: 'week', label: 'Multiple times a week' },
      { id: 'day', label: 'Multiple times a day' },
    ],
  },
  pages: [
 {
  "id": "identify",
  "title": "Unlocking and recognizing",
  "scale": "use",
  "items": [
   {
    "id": "face-unlock",
    "text": "Face recognition to unlock a device",
    "compare": {
     "s26": [
      1,
      3,
      2,
      4,
      3,
      3,
      114
     ],
     "f25": [
      0,
      1,
      2,
      2,
      3,
      1,
      57
     ]
    }
   },
   {
    "id": "finger-unlock",
    "text": "Fingerprint to unlock a device",
    "compare": {
     "s26": [
      1,
      3,
      9,
      26,
      17,
      15,
      59
     ],
     "f25": [
      0,
      1,
      3,
      28,
      4,
      5,
      25
     ]
    }
   },
   {
    "id": "gov-id",
    "text": "Face or fingerprint recognition by the government (e.g., at border control)",
    "compare": {
     "s26": [
      12,
      20,
      52,
      0,
      44,
      0,
      2
     ],
     "f25": [
      6,
      10,
      24,
      0,
      24,
      0,
      1
     ]
    }
   },
   {
    "id": "photo-tags",
    "text": "Face recognition in photo tagging",
    "compare": {
     "s26": [
      26,
      31,
      26,
      4,
      32,
      5,
      3
     ],
     "f25": [
      8,
      12,
      16,
      3,
      25,
      1,
      1
     ]
    }
   }
  ]
 },
 {
  "id": "recommend",
  "title": "Recommendations",
  "scale": "use",
  "items": [
   {
    "id": "google",
    "text": "Google search",
    "compare": {
     "s26": [
      1,
      0,
      5,
      2,
      14,
      20,
      88
     ],
     "f25": [
      0,
      1,
      1,
      0,
      3,
      17,
      44
     ]
    }
   },
   {
    "id": "youtube",
    "text": "YouTube video recommendations",
    "compare": {
     "s26": [
      3,
      7,
      9,
      6,
      27,
      30,
      48
     ],
     "f25": [
      1,
      3,
      3,
      3,
      17,
      12,
      26
     ]
    }
   },
   {
    "id": "netflix",
    "text": "Netflix recommendations",
    "compare": {
     "s26": [
      6,
      11,
      19,
      13,
      48,
      18,
      14
     ],
     "f25": [
      2,
      8,
      11,
      7,
      27,
      10,
      1
     ]
    }
   },
   {
    "id": "tiktok",
    "text": "TikTok recommendations",
    "compare": {
     "s26": [
      4,
      26,
      15,
      4,
      10,
      19,
      51
     ],
     "f25": [
      0,
      19,
      6,
      5,
      4,
      13,
      16
     ]
    }
   },
   {
    "id": "spotify",
    "text": "Spotify’s algorithmic playlists (Discover Weekly, Daily Mix, radio)",
    "compare": {
     "s26": [
      3,
      23,
      27,
      5,
      24,
      17,
      31
     ],
     "f25": [
      1,
      13,
      11,
      1,
      9,
      17,
      13
     ]
    }
   },
   {
    "id": "feeds",
    "text": "Algorithmic social media feeds (Instagram, Facebook, X’s “For you”, Bluesky’s “Discover”)",
    "compare": {
     "s26": [
      3,
      4,
      10,
      6,
      7,
      25,
      74
     ],
     "f25": [
      2,
      1,
      4,
      2,
      4,
      16,
      37
     ]
    }
   }
  ]
 },
 {
  "id": "act",
  "title": "Machines that act",
  "scale": "use",
  "items": [
   {
    "id": "vacuum",
    "text": "Robot vacuum (e.g., Roomba)",
    "compare": {
     "s26": [
      9,
      75,
      23,
      6,
      7,
      9,
      1
     ],
     "f25": [
      5,
      38,
      9,
      5,
      5,
      1,
      0
     ]
    }
   },
   {
    "id": "self-drive-car",
    "text": "Self-driving mode in a personal car (e.g., Tesla “Full Self-Driving”, Ford BlueCruise)",
    "compare": {
     "s26": [
      4,
      84,
      21,
      2,
      10,
      2,
      5
     ],
     "f25": [
      1,
      48,
      6,
      2,
      5,
      2,
      2
     ]
    }
   },
   {
    "id": "robotaxi",
    "text": "Self-driving ride-hail (e.g., Waymo, Zoox, Tesla Robotaxi)",
    "compare": {
     "s26": [
      5,
      103,
      14,
      1,
      4,
      0,
      2
     ],
     "f25": [
      6,
      54,
      6,
      0,
      0,
      0,
      0
     ]
    }
   },
   {
    "id": "starship",
    "text": "UCI food delivery robots (Starship before summer 2026, Grubhub recently)",
    "compare": {
     "s26": [
      8,
      79,
      25,
      7,
      11,
      0,
      0
     ],
     "f25": [
      3,
      47,
      12,
      2,
      1,
      0,
      0
     ]
    }
   },
   {
    "id": "chess",
    "text": "Playing chess or Go against a computer",
    "compare": {
     "s26": [
      6,
      55,
      39,
      9,
      17,
      4,
      0
     ],
     "f25": [
      0,
      25,
      20,
      6,
      12,
      3,
      0
     ]
    }
   },
   {
    "id": "games",
    "text": "Other games against a computer",
    "compare": {
     "s26": [
      5,
      21,
      41,
      18,
      33,
      8,
      4
     ],
     "f25": [
      2,
      11,
      18,
      7,
      20,
      5,
      3
     ]
    }
   }
  ]
 },
 {
  "id": "chatbots",
  "title": "Chatbots",
  "scale": "use",
  "items": [
   {
    "id": "chatgpt",
    "text": "ChatGPT, from OpenAI",
    "compare": {
     "s26": [
      0,
      5,
      17,
      9,
      31,
      39,
      29
     ],
     "f25": [
      0,
      0,
      9,
      1,
      29,
      9,
      18
     ]
    }
   },
   {
    "id": "claude",
    "text": "Claude, from Anthropic",
    "compare": {
     "s26": [
      45,
      55,
      7,
      2,
      11,
      6,
      4
     ],
     "f25": [
      40,
      19,
      2,
      0,
      1,
      2,
      1
     ]
    }
   },
   {
    "id": "gemini",
    "text": "Gemini, from Google (including the AI answers in Google search)",
    "compare": {
     "s26": [
      3,
      31,
      36,
      5,
      21,
      18,
      16
     ],
     "f25": [
      5,
      27,
      12,
      3,
      7,
      10,
      2
     ]
    }
   },
   {
    "id": "deepseek",
    "text": "DeepSeek",
    "compare": {
     "s26": [
      54,
      52,
      11,
      5,
      5,
      3,
      0
     ],
     "f25": [
      25,
      20,
      11,
      2,
      4,
      1,
      1
     ]
    }
   },
   {
    "id": "grok",
    "text": "Grok, from xAI"
   },
   {
    "id": "copilot",
    "text": "Microsoft Copilot"
   },
   {
    "id": "perplexity",
    "text": "Perplexity"
   },
   {
    "id": "zotgpt",
    "text": "ZotGPT, UCI’s chatbot"
   }
  ]
 },
 {
  "id": "make",
  "title": "Making pictures, music and video",
  "scale": "use",
  "items": [
   {
    "id": "midjourney",
    "text": "Midjourney",
    "compare": {
     "s26": [
      103,
      20,
      0,
      4,
      1,
      2,
      0
     ],
     "f25": [
      54,
      10,
      1,
      0,
      1,
      0,
      0
     ]
    }
   },
   {
    "id": "suno",
    "text": "Suno music generator",
    "compare": {
     "s26": [
      99,
      22,
      4,
      1,
      2,
      1,
      0
     ],
     "f25": [
      58,
      7,
      1,
      0,
      0,
      0,
      0
     ]
    }
   },
   {
    "id": "video",
    "text": "Any AI video generator",
    "compare": {
     "s26": [
      44,
      64,
      13,
      1,
      7,
      1,
      0
     ],
     "f25": [
      33,
      25,
      5,
      0,
      3,
      0,
      0
     ]
    }
   },
   {
    "id": "chat-images",
    "text": "Making images inside a chatbot (e.g., ChatGPT, Gemini)"
   }
  ]
 },
 {
  "id": "agents",
  "title": "AI that does things for you",
  "scale": "use",
  "items": [
   {
    "id": "browser-agent",
    "text": "An agent that works in your browser or computer (e.g., Claude Code or Cowork, Perplexity Comet, ChatGPT Codex)"
   },
   {
    "id": "personal-agent",
    "text": "An always-on personal agent (e.g., OpenClaw, Meta’s Muse, ChatGPT’s Dots)"
   },
   {
    "id": "voice",
    "text": "Voice assistants (e.g., Siri, Alexa, Gemini Live)"
   },
   {
    "id": "companion",
    "text": "AI companions or characters (e.g., Character.AI)"
   }
  ]
 }
],
};
