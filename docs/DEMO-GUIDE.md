# Lumen demo video: the complete guide

Everything is set up so you only have to record. Follow **Part A** once (about 15 minutes). Then record **Part B** scene by scene: what to say, what to click, and what to type.

- Live app: https://lumen-woad-two.vercel.app
- Target length: **2:50** (the limit is 3:00). Leave 10 seconds of slack.
- **The easy way to record:** record each scene as its own short clip, then join them. Cut out the waiting and typing. Nobody needs to watch you type.

---

## Part A: Set up once, before you record

### 1. Chrome, microphone and screen
1. Use **Google Chrome**. Two features need it: Read along and Talk it through use Chrome's speech recognition.
2. Make a clean Chrome profile for recording: click your profile picture, then **Add**, then **Continue without an account**. No bookmarks, no other extensions, no personal tabs.
3. Make the window large: 1920×1080 if you can, or full screen with **F11**. Zoom the page to **110%** (Ctrl and +) so text is readable in the video.
4. Plug in earphones with a mic if you have them. A quiet room matters more than the mic.
5. Turn on **Focus assist / Do not disturb** in Windows, so no pop-ups appear.

### 2. Install Focus Shield, for the focus scene
1. Open https://lumen-woad-two.vercel.app/shield.html and click the download for the **.zip**. Unzip it.
2. Open `chrome://extensions`, switch on **Developer mode** (top right), click **Load unpacked**, and choose the unzipped `lumen-focus-shield` folder.
3. Reload Lumen. It's working if the Focus dialog says Focus Shield is on.

### 3. Set up the demo class with one link
1. In the recording profile, open **https://lumen-woad-two.vercel.app/#demo**
2. Click **OK** on "Set up a sample class on this device?".
3. Wait about 10 seconds for the message "Demo class ready". You now have:
   - a class **Year 8 Science** (Ms Rao, Lumen Demo School);
   - **you, as the student "Sam"**;
   - homework, **"How do plants make food?"**, with pasting turned off and a reading attached;
   - three sample classmates: **Asha** (did it herself, explained it well), **Ravi** (mostly pasted, couldn't explain) and **Mia** (started).
4. Allow the microphone once: click **Read along** on any reading, press **Allow**, then **Stop**.

> If anything goes wrong, open the `/#demo` link again. It replaces the old demo class with a fresh one.

### 4. Optional: turn the AI on
Not needed. Every scene below works in **offline mode**, and "works with no AI and costs nothing" is part of the pitch. If you add a Groq key anyway (`vercel env add GROQ_API_KEY production`, then `vercel --prod`), the talk-it-through questions will be worded differently from the ones in this guide. Just answer them naturally.

### 5. Do one full practice run without recording
It takes 5 minutes and you'll be much smoother. After the practice, open `/#demo` again to reset the class. Your practice homework then belongs to the old class and won't show up.

Have a screen recorder ready:
- **Windows:** the Snipping Tool's **Record** option (Win+Shift+R), or Xbox Game Bar (Win+Alt+R).
- **Join clips:** Clipchamp, which comes with Windows.
- **Upload:** YouTube, **Unlisted**.

---

## Part B: The script, scene by scene

Times are where each scene starts in the final video. Text in quotes is what you **say**.

### Scene 1 (0:00 to 0:15): Hook
**Show:** the Lumen home page (click the **Lumen** logo top left).
**Say:** "One in five students has a reading difficulty, studies next to TikTok, and can now paste any homework answer from AI. So teachers can't tell who actually learned it. This is Lumen."

### Scene 2 (0:15 to 0:35): Find my reading style
**Click:** **✨ Find my reading style (1 min)**. On each "Which is easier to read?" screen, pick an option quickly. Click **Use my style** at the end.
**Say:** "Every student reads differently. In one minute Lumen finds your style: font, spacing, colours and reading speed. Then every reading adapts to you."
*Edit tip: speed this clip up 2×.*

### Scene 3 (0:35 to 1:05): Read aloud and Read along
**Click:** the reading **How plants make food: photosynthesis** in the library. Press **Space**: words light up as they're read. Press **Space** again to stop.
Then click **Read along** and read these two sentences out loud. Skip the word *green* on purpose:
> "Photosynthesis is the process by which plants, algae and some bacteria convert light energy into chemical energy that is stored in glucose. It takes place mainly in the leaves."

Click **Stop**. Your words per minute and the words to practise appear.
**Say (during read-aloud):** "Lumen reads anything aloud, word by word."
**Say (after Stop):** "And with Read along, it listens to the student read. It follows along, catches skipped words, and tracks reading speed. That normally needs a teacher sitting one-to-one."

### Scene 4 (1:05 to 1:25): Learn a topic
**Click:** **Learn a topic**, type `photosynthesis`, then **Search**. Open the top result and start the journey. Show one part and click the right answer on its checkpoint.
**Say:** "Students can learn any topic for free. Lumen turns an easy article into a journey: what do you already know, read it part by part with a check after each, then explain it back in your own words."

### Scene 5 (1:25 to 2:10): Homework coach and Talk it through (the key scene)
**Click:** **Class**, then **Start** on **How do plants make food?**

Record this scene in pieces and cut the typing. Type exactly what's below and every checkpoint passes.

**Stage 1, Understand.** The checkpoint asks what "explain" means. Click **"Say how or why something happens, with reasons..."**. In the box, type:
> It wants me to say how a plant makes sugar and why light matters, giving reasons.

Click **Next: ideas →**.
**Say:** "For homework, Lumen never writes the answer. It coaches. It decodes the question, and every stage ends with a checkpoint."

**Stage 2, Ideas.** In the ideas box, type:
```
- plants make glucose in their leaves
- chlorophyll absorbs light energy
- water is split and oxygen is released
- carbon dioxide is turned into sugar
```
Strongest idea:
> Chlorophyll absorbing light is strongest because that energy powers everything else.

Click **Next: plan →**.

**Stage 3, Plan.** Type one line in each box:
1. `Plants make glucose by photosynthesis`
2. `Light gives the energy to split water`
3. `Calvin cycle turns carbon dioxide into sugar`

On the checkpoint, click **Add an example or evidence**. Then click **Next: write →**.

**Stage 4, Write.** 🎬 *Show this one on camera.* First copy any sentence from the reading (select it, Ctrl+C), then press **Ctrl+V** in the box: Lumen refuses, because pasting is off for this homework. Then type each part and click **Check this part →**:
- Part 1: `A plant makes its own food by photosynthesis. In its leaves, it turns carbon dioxide and water into glucose.`
- Part 2: `It needs light because chlorophyll absorbs light energy, and the plant uses that energy to split water and release oxygen.`
- Part 3: `For example, in the Calvin cycle the plant uses that stored energy to turn carbon dioxide from the air into sugar.`

After each part **the draft hides** and Lumen asks you about it from memory. Type the matching answer and click the key word you used:
- After part 1: `It says plants make glucose from carbon dioxide and water.`
- After part 2: `It says light energy is needed to split water.`
- After part 3: `It says the Calvin cycle turns carbon dioxide into sugar.`

**Say:** "Pasting is off for this homework. After each part, the draft hides and the student explains it from memory. You can't do that for work you didn't write."

**Stage 5, Review: Talk it through.** 🎬 *Show this on camera.* Under **🎙️ Talk it through**, click **Start**. Lumen asks two questions about *your* answer. Click **🎙️ Answer out loud** and speak:
- Question 1 ("...it turns carbon dioxide and water into glucose. Why is that true?"):
  > "Because the leaves have chlorophyll that catches light energy, and the plant uses that energy to join carbon dioxide and water together to make glucose."
- Question 2 ("You used the word energy..."):
  > "Energy is what powers the plant. It comes from light, and the plant stores it in glucose so it can grow."

The result appears: **Explained it well ✓**. Point at the **writing record** (100% typed or spoken, 0 pastes, checkpoints passed). Click **Submit to my teacher**.
**Say:** "Before handing in, students talk it through: Lumen asks about their own answer, out loud. You can paste an essay, but you can't defend one you didn't write."

### Scene 6 (2:10 to 2:25): The teacher view
**Click:** **Class**, then **I'm a teacher**. Open **How do plants make food?**
**Say:** "The teacher sees the learning, not just the answer. Asha wrote it herself and explained it well. Ravi pasted most of it and couldn't explain it. And Sam, that's me, did it all. No emails, no passwords: just a class code."

### Scene 7 (2:25 to 2:45): Focus
**Click:** **Focus** (top right), choose **😟 Stressed**, then **Start focusing**. Show 3 seconds of the breathing exercise. Open a new tab, go to **youtube.com**, and the calm block page appears. Then open **khanacademy.org**: it works.
**Say:** "Focus starts by asking how you feel. Stressed students get a shorter session and a breather first. Then Focus Shield blocks distractions, but never your study tools."

### Scene 8 (2:45 to 2:55): Free by design
**Click:** **Tutor**, type `What is chlorophyll?`, and send. An answer appears even in offline mode. Point at the **Offline mode** pill.
**Say:** "Lumen can use Claude, ChatGPT, Gemini or free models, and it works with no AI at all. So it runs on a cheap Chromebook with bad Wi-Fi, and costs nothing."

### Scene 9 (2:55 to 3:00): Close
**Show:** the Lumen home page.
**Say:** "Lumen: read it your way, learn it yourself. Free, and made for every student."

---

## If something goes wrong
| Problem | Fix |
|---|---|
| Read along or Talk it through doesn't hear you | Check that Chrome has mic permission (the lock icon in the address bar). As a last resort, type the answer: it still works, but it's marked "typed" for the teacher. |
| A checkpoint says "Write a bit more" or "Try again" | Use the exact text in this guide. It has been tested. |
| The homework isn't in Class | Open `/#demo` again and click OK. |
| YouTube isn't blocked | Check Focus Shield in `chrome://extensions`, reload Lumen, start a new focus session. |
| Talk it through asks different questions | Your AI key is on. Answer naturally in 2 to 3 sentences, using words from your own answer. |

## After recording: submit
1. Upload to YouTube as **Unlisted** and copy the link.
2. On Devpost, paste the text from `docs/SUBMISSION.md` (tagline, What it does, How we built it, and the other sections).
3. Add the video link and the live app link: https://lumen-woad-two.vercel.app
4. Add your **Ryze ID**, then submit before **Dec 18, 13:15 IST** (Dec 17, 11:45 PM PST).
5. Optional: screenshots of the reader, the homework coach and the teacher view for the gallery.
