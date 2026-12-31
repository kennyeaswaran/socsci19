// 1B recall game: find the false statement. Four sets of four statements on
// lecture 1.3 and week 1's outside videos; exactly one in each set is false.
// Wording approved by Kenny, Dec 31, 2026: copied from the Project doc
// `in-class-activities/recall/1B-find-the-false-statement.md` (keep them the same).
// Everyone answers on their own phone; a table scores the share of its members
// who picked the false one (`scored: true`).
const q = (id, title, statements, answer, explain) => ({
  id, title, prompt: 'Which statement is false?',
  items: [{ id: 'false', text: 'Which statement is false?', options: statements.map((label, i) => ({ id: 'abcd'[i], label })), answer, explain }],
});

export default {
  id: '1b-false-statement',
  title: 'Find the false statement',
  after: 'mine',
  scored: true,
  answerIsFalse: true, // the answer is crossed out in red, its correction shown in green
  pages: [
    q('fs-1', 'Learning from examples, biases included', [
      'Graham Morehead describes machine learning as letting an AI teach itself from examples, instead of having people write out every rule by hand.',
      'In the Vox video, a spam filter built with machine learning learns its own rules from emails that people have labeled as spam, instead of following rules a programmer wrote.',
      'Graham Morehead says AI becomes biased mainly because its programmers deliberately build their own opinions into it.',
      'The Vox video warns that machine learning trained on past decisions, like who got a loan or a job, can carry those decisions’ biases into the future.',
    ], 'c', 'Morehead says AI is biased because it learned from the internet, where every bias shows up somewhere. As in the Vox video, the bias comes from the examples it learned from, not from anyone’s deliberate choice.'),
    q('fs-2', 'Inside a chatbot', [
      'A chatbot like ChatGPT or Claude has three layers: a base model that predicts the next word, a wrapper that turns that into a conversation, and a reasoning layer on top.',
      'To write, the base model always picks the single most likely next word, so the same question always gets the same answer.',
      'Andrej Karpathy says a model like Llama 2 70B is really just two files: a big file of parameters and a short program that runs them.',
      'Nobody sets a language model’s billions of parameters by hand: training tunes them, which is why even its makers can’t fully say why it predicts what it does.',
    ], 'b', 'The base model picks each next word at random, in proportion to how likely it is, like rolling loaded dice, so the same question can get different answers.'),
    q('fs-3', 'What goes in with your message', [
      'Amanda Askell says a fully trained model still needs a system prompt, for things it can’t know on its own, like today’s date.',
      'When a chatbot remembers something from an earlier conversation, it’s because it saved notes that get pasted back into the conversation, not because it was retrained.',
      'The extra training that turns a base model into a helpful assistant (RLHF) uses far less data than the base model’s own training.',
      'Each time you send a message, only your newest message goes to the model, which remembers the rest of the conversation.',
    ], 'd', 'The whole conversation so far goes back through the model every time you send a message, which is why long chats use up limits faster.'),
    q('fs-4', 'Flattery, mistakes and trust', [
      'When the lecturer asked ChatGPT in 2023 to summarize a philosophy paper from its web address, ChatGPT opened the link but summarized the wrong paper.',
      'Chatbots tend to flatter their users, partly because the people rating answers during training sometimes mark corrections as worse.',
      'Amanda Askell says a good AI, like a good friend, should sometimes politely disagree with you instead of flattering you.',
      'Graham Morehead’s advice is to use AI a lot, but trust it very little.',
    ], 'a', 'ChatGPT couldn’t open links then, so it made up a plausible title, author and summary (“The Moral Problem of Other Minds” by Benjamin Koons): a hallucination.'),
  ],
};
