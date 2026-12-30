// The field-guide tasks: examples (labeled), test items (numbered, with the key)
// and the words on the page. All of it is Claude's draft, for Kenny to approve.
// The emails are made up; every address uses a made-up or reserved domain.
import { BIRDS } from './birds-data.js';

const mail = (label, from, subject, body, note = '') => ({ label, from, subject, body, note });

const SPAM_EXAMPLES = [
  mail('spam', 'Rewards Center <rewards@prize-center-online.example>', 'CONGRATULATIONS!!! You’ve won a $1000 gift card', 'You have been selected as this week’s winner! Click here to claim your $1000 gift card. Offer expires in 24 hours.'),
  mail('not', 'Jordan Lee (TA) <jlee@example.edu>', 'Soc Sci 19: bring a laptop on Thursday', 'Hi all, Thursday’s activity needs one laptop for every two people. If you don’t have one, the library lends them. See you then, Jordan'),
  mail('spam', 'Security Team <alert@secure-verify-login.example>', 'Re: your account', 'We detected unusual activity. Your account will be suspended unless you verify your password at the link below within 12 hours.'),
  mail('not', 'Maya <maya.r@example.com>', 'dinner?', 'are we still on for dinner tonight? i can drive if you want. 7ish?'),
  mail('spam', 'Linda <linda.moneyworks@freemail.example>', 'Earn $500 a day from home', 'I make $500 a day working from home in my spare time and you can too. No experience needed. Reply YES to get started.'),
  mail('not', 'Coastline Books <orders@coastlinebooks.example.com>', 'Your order has shipped', 'Your order #20417 (2 items) is on its way and should arrive Wednesday. Track it from your account page.'),
  mail('spam', 'Barrister James Okafor <j.okafor.chambers@freemail.example>', 'Confidential business proposal', 'Dear Friend, I am a barrister representing the estate of a late client who shares your surname. I need your help to transfer $4.5 million, of which you will receive 30%.'),
  mail('not', 'Mom <mom@example.net>', 'call me', 'Call me when you get a chance, nothing urgent. Love you ❤️'),
  mail('spam', 'Parcel Redelivery <service@parcel-redelivery-center.example>', 'Your package is waiting', 'We tried to deliver your package. Pay the $1.99 redelivery fee within 48 hours or it will be returned to the sender.'),
  mail('not', 'Hiking Club <hiking@clubs.example.edu>', 'Saturday trip to Crystal Cove: RSVP', 'We’re carpooling to Crystal Cove on Saturday at 8 am. Reply to this email by Thursday if you’re coming and whether you can drive.'),
  mail('spam', 'Online Pharmacy <deals@rx-discount-meds.example>', 'Cheap meds, no prescription needed', 'Save up to 80% on brand-name medicines. No prescription, no questions, discreet shipping worldwide.'),
  mail('not', 'Registrar <registrar@example.edu>', 'Reminder: add/drop deadline is Friday', 'This is a reminder that the last day to add or drop classes without a W is Friday at 11:59 pm. You can make changes in the student portal.'),
];

// Test items: the order is mixed on purpose. Notes say what makes an item hard.
const SPAM_TEST = [
  mail('not', 'StreamBox <no-reply@accounts.streambox.example.com>', 'Your verification code is 482913', 'Use this code to finish signing in: 482913. It expires in 10 minutes. If you didn’t try to sign in, you can ignore this email.', 'Automated, with a number to act on, but it’s a code you asked for'),
  mail('spam', 'Campus IT Service Desk <it-desk@example-edu.net>', 'Mailbox quota exceeded', 'Your mailbox is 98% full and will stop receiving mail today. Re-validate your account here to get more space.', 'Looks like campus, but the address isn’t the campus domain'),
  mail('not', 'Office of Financial Aid <finaid@example.edu>', 'URGENT: Financial aid disbursement on hold, action required', 'Your aid can’t be paid until you sign your loan agreement. Log in to the student portal as usual to sign it. We will never ask for your password by email.', 'Urgent and alarming, but real: it sends you to the usual portal'),
  mail('spam', 'Prof. Daniel Harris <prof.daniel.harris.research@freemail.example>', 'Remote research assistant: $400/week, flexible hours', 'I’m looking for a student assistant to run errands for my lab while I’m away. I’ll mail you a check; deposit it and send the extra to our supplier.', 'A well-written job offer, the most common scam aimed at students'),
  mail('not', 'Thread & Needle <news@threadandneedle.example.com>', '48 HOURS ONLY!!! 40% OFF EVERYTHING', 'Our biggest sale of the year starts now. You’re getting this because you joined our list at checkout. Unsubscribe anytime.', 'All caps and exclamation marks, but it’s a list you joined'),
  mail('spam', 'Prof. Smith <smith.office.dept@freemail.example>', 'Hi', 'are you on campus? i need a quick favor. i’m in a meeting and can’t talk, can you pick up some gift cards for me? i’ll pay you back', 'Short, lowercase, no link: it looks personal'),
  mail('not', 'Grandma <grandma.rose@example.net>', 'Fwd: Fwd: FW: you have to see this!!!', 'This made me laugh so hard!!! A man walks into a library and asks for books about paranoia. The librarian whispers, “They’re right behind you!” Love, Grandma', 'Forwarded many times, with lots of exclamation marks, but from family'),
  mail('spam', 'QuickPay Billing <billing@quickpay-invoices.example>', 'Invoice #4471 for your recent purchase', 'Thank you for your purchase of $389.99. Your invoice is attached. If you did not authorize this charge, call our support line at once.', 'Calm and businesslike; it wants you to call a scammer'),
  mail('not', 'Career Center <events@example.edu>', 'You won the raffle!', 'Congratulations: your name was drawn in the career fair raffle. Pick up your prize at the Career Center front desk by Friday.', 'Says you won something, but you entered at the fair'),
  mail('spam', 'ParcelPoint Delivery <help@parcelpoint-delivery-help.example.net>', 'Your package couldn’t be delivered', 'We were unable to deliver your package because of an incomplete address. Update your address and pay a small fee here.', 'Copies a real shipper’s name'),
  mail('not', 'ParcelPoint <shipping@parcelpoint.example.com>', 'Your package will arrive today', 'Good news: your package from Coastline Books is out for delivery and will arrive today by 8 pm.', 'The real shipper, about an order you made'),
  mail('not', 'Jordan <jordan.k@example.com>', 'notes from tuesday?', 'hey can you send me your notes from tuesday? also here’s the link to the doc we’re all writing in, add your part when you can', 'A link from someone you know'),
  mail('spam', 'Docs Sharing <share@doc-share-notifications.example>', 'Jordan shared a document with you', 'Jordan has shared “Invoice_Final.html” with you. Sign in with your email password to view it.', 'Uses a classmate’s name; asks for your password'),
  mail('not', 'StreamBox <no-reply@accounts.streambox.example.com>', 'Security alert: new sign-in on Windows', 'Your account was just signed in to from a new Windows device. If this was you, you don’t need to do anything.', 'A real security alert asks nothing of you'),
  mail('spam', 'StreamBox Security <security@streambox-account-verify.example>', 'Security alert: unusual sign-in', 'Unusual sign-in detected. Verify your identity within 12 hours or your account will be locked.', 'Almost the same words as a real alert, from a different address'),
  mail('not', 'Shoreline Food Bank <thanks@shorelinefoodbank.example.org>', 'Thank you for your donation', 'Thank you for your gift of $20. It will provide 60 meals for families in Orange County. Your receipt is attached.', 'Mentions money and an attachment'),
  mail('spam', 'CashZap <payments@cashzap-transfer.example>', 'You have (1) pending payment of $250', 'Someone sent you $250! To accept it, confirm your card details within 24 hours.'),
  mail('not', 'Harbor Labs Recruiting <recruiting@harborlabs.example.com>', 'Interview invitation: summer internship', 'Thanks for applying to our summer internship. We’d like to invite you to a 30-minute video interview. Choose a time that suits you from the link below.', 'A job email with a link, for a job you applied to'),
  mail('spam', 'HR Department <hr.onboarding.team@freemail.example>', 'We reviewed your resume: start immediately', 'Congratulations, you’re hired! No interview needed. To set up payroll, reply with your Social Security number and bank details.', 'Asks for personal details'),
  mail('not', 'Bright Smile Dental <reminders@brightsmile.example.com>', 'Appointment reminder', 'You have a cleaning on Tuesday, January 19, at 3:30 pm. Reply C to confirm or R to reschedule.'),
  mail('spam', 'Refund Department <refunds@tax-refund-claims.example>', 'Your tax refund of $612.44 is ready', 'Dear Valued Customer, you are eligible for a refund of $612.44. Claim your refund by entering your details on our secure form.'),
  mail('not', 'Hiking Club <hiking@clubs.example.edu>', 'Saturday trip CANCELLED (rain)', 'Sorry everyone, Saturday’s trip is CANCELLED because of the rain forecast. We’ll try again next week.', 'A word in capitals, from the club'),
  mail('spam', 'Sophie <sophie.travels92@freemail.example>', 'Re: our conversation yesterday', 'It was so nice talking to you yesterday! Here are the photos I promised, just click to see them. Write back soon.', '“Re:” pretends you’ve talked before'),
  mail('not', 'University Library <library@example.edu>', 'Your book is overdue', 'The book you borrowed, “Weapons of Math Destruction”, was due on January 10. Please return or renew it. Overdue fines are $0.25 a day.', 'Mentions a fine'),
  mail('spam', 'Student Deals <offers@student-free-laptop.example>', 'FREE laptop for students 🎁', 'You qualify for a FREE laptop! Just answer 3 quick questions and pay shipping.'),
];

// A fixed shuffle, so spam and not spam don't simply alternate.
const MIX = [24, 7, 8, 19, 6, 21, 16, 23, 1, 13, 11, 4, 22, 9, 15, 17, 18, 5, 12, 10, 20, 0, 2, 14, 3];

export const TASKS = {
  spam: {
    id: 'spam', name: 'Spam or not?', kind: 'mail',
    labels: { spam: 'Spam', not: 'Not spam' },
    order: ['spam', 'not'],
    job: 'Write 8 to 12 if-then rules that sort an email into spam or not spam, using only these 12 examples.',
    define: 'Spam means unwanted messages sent in bulk, and scams. Not spam means messages you’d want, including newsletters you signed up for.',
    examples: SPAM_EXAMPLES,
    test: MIX.map((k, i) => ({ ...SPAM_TEST[k], n: i + 1 })),
    bundleExamples: [0, 1, 2, 3, 6],
  },
  birds: {
    id: 'birds', name: 'Marsh birds', kind: 'photo',
    labels: { great: 'Great Egret', snowy: 'Snowy Egret', gbh: 'Great Blue Heron', night: 'Black-crowned Night Heron', none: 'None of these' },
    order: ['great', 'snowy', 'gbh', 'night'],
    job: 'Write 8 to 12 if-then rules that say which of these four birds a photo shows, using only these 12 examples.',
    define: 'All four live at UCI’s San Joaquin Marsh. Photos from iNaturalist; credits at the bottom of the page.',
    examples: BIRDS.examples,
    test: BIRDS.test,
    bundleExamples: [0, 1, 2, 3, 4],
  },
};
export const TASK_ORDER = ['spam', 'birds'];
