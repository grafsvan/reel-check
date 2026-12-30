# reel-check

რილსის ან მოკლე ვიდეოს შემოწმება: რას ამბობს, მართალია თუ არა, რა ღირს ნამდვილად და გვჭირდება თუ არა. არაფერს აყენებს.

Checks what a reel or short video promises: what it says, whether it is true, what it really costs, and whether you need it. Installs nothing.

## დაყენება / Install

Node.js 22+, ffmpeg, yt-dlp, Python: `pip install yt-dlp faster-whisper`

```
git clone https://github.com/grafsvan/reel-check ~/.claude/skills/reel-check
```

Windows PowerShell: `git clone https://github.com/grafsvan/reel-check "$HOME\.claude\skills\reel-check"`

მერე Claude Code-ში უბრალოდ დაწერე, რა გინდა. / Then just say what you want in Claude Code.

## გამოყენება ხელით / Use by hand

```
node scripts/reel.mjs fetch "https://..." --out reel
node scripts/reel.mjs repo owner/name
node scripts/reel.mjs find composio
node scripts/reel.mjs have price competitor
```

შემოწმება / Tests: `node tests/check.mjs`

## საზღვრები / Limits

- სახელებს მეტყველებიდან ხშირად არასწორად იგებს, ამიტომ ეკრანიც უნდა ნახოს. / Names are often misheard, so the frames must be read too.
- ქართული მეტყველების ამოცნობა არ შემოწმებულა. / Georgian speech recognition is untested.
- შესვლის მიღმა დამალულ ვიდეოს ვერ კითხულობს. / Cannot read videos behind a login.
- შემოწმებულია მხოლოდ Windows-ზე. / Tested on Windows only.

MIT licence.
