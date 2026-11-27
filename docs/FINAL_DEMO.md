# Group 5 · Final Website Demo

目标：约 6–7 分钟；英文台词约 690 词，加上点击和等待。只有英文需要读出来。James 操作同一个 Chrome 窗口并共享屏幕，两个人轮流说话；无需换电脑。网站：[GitHub Pages](https://james-fu9.github.io/CS571_bittersweet-journey/)。

## 录制前准备（不念）

- 用同一个浏览器提前读完并收藏除 Dujiangyan 以外的八章，确认 My seals 是 8/9。用正常阅读流程准备，不修改浏览器数据。Dujiangyan 保留未完成。
- 在 Journal 点击 Download backup 保存这份 8/9 状态；重录时可以恢复。准备空白的 Dujiangyan 手记。
- 打开 Atlas，语言选 EN，声音关闭。另开 GitHub 的 AI.txt 标签页。准备在 Chrome 的手机设备工具中选择 390×844；先练习一次开关。
- 预计时长包括操作；先练一次，控制在 5–8 分钟。结尾工时是你们确认的 check-in 后每人新增 4–5 小时，不包括之前的 4.5 小时。

## 0:00–0:45 · James · Introduction and progress

【点击提示：展示已部署的 Atlas，地址栏保持可见。轻轻移动鼠标，让地图灯光跟随；短暂拖动地图。】

Hi, we’re Group Five. I’m James, and I’m presenting with Yanbing. Our project is Bittersweet Journey, a bilingual reading website inspired by Yu Qiuyu’s writing.

This is our live website on GitHub Pages. Readers explore places on a map, read in English or Chinese, and collect chapter seals.

Since the check-in, we added a searchable chapter directory, a reading journal, and backup and restore. We also improved portrait reading on phones. Today, we’ll show how these features work together.

## 0:45–1:30 · Yanbing · Content and reading experience

【点击提示：James 打开 Atlas 的 All locations，选 My Hometown，再点击进入按钮。点击底部 Section 3，切换 中文，再切回 EN。】

I’m Yanbing. I mainly focused on the content and the reading experience.

The website has nine chapters. My Hometown contains the authorized literary text and its English translation. The other eight chapters are original project guides with background information, reading prompts, and source links.

Here, the map changes with the section we’re reading. We can also switch languages without losing our section. We wanted the landscape and the text to feel connected, while keeping the reading controls easy to understand.

## 1:30–2:50 · James · Search, filters, and continue reading

【点击提示：点 Chapters，在 Search chapters 输入“都江堰”。点击唯一卡片的 Start reading；如果已访问过，点 Continue reading。先点 Section 1，再点 Section 2。】

The new Chapters page gives readers another way to explore. I can search using a Chinese title even when the interface is in English.

Each card shows whether a chapter is new, in progress, or collected. It also shows how many sections I’ve visited.

I’ll open Dujiangyan and move to section two.

【点击提示：点 Chapters；Reading status 选择 In progress；点击都江堰卡片的 Continue reading · Section 2。按 Command+R 刷新，等页面加载完。】

Now I’ll leave the chapter and filter for reading in progress. The button tells me exactly where I stopped.

When I return, section two is selected. Refreshing the page keeps that position too. Each chapter has its own bookmark, so moving between chapters doesn’t overwrite another chapter’s place.

## 2:50–3:40 · Yanbing · Completion and ending

【点击提示：点 Section 3，在右侧正文区域滚到底，展示 Explore further 来源链接；点击 Complete guide · Collect seal。等自动回到地图，再点 My seals → Open the ending → Continue 两次。】

The guide connects the place with questions for reflection. Readers can follow the source links if they want to learn more.

We completed eight chapters before recording so we can show the ending without going through every guide today. Dujiangyan is the last one.

The collect button becomes available after visiting all sections and reaching the end. Now we have nine seals, and the ending is unlocked. It brings together ideas about water, travel, and how we see a place. Revisiting a completed chapter doesn’t create duplicate seals.

## 3:40–5:05 · James · Journal and backup

【点击提示：点 Journal；Choose a chapter 选 Dujiangyan Irrigation System；输入 “Water shapes both the landscape and daily life.”；刷新，再次选择都江堰，展示文字保留。】

The journal is another addition since our check-in. Readers can keep a separate reflection for each chapter.

I’ll write a short note here. After refreshing, the note is still there. These notes save in this browser and are not sent to a server.

【点击提示：向下滚动点 Download backup。回到文本框，把句末改成 “Temporary edit.”；向下到 Restore a backup (JSON)，选择刚下载的文件。展示确认框，点 Replace and restore；回到都江堰手记，展示原句恢复。】

The backup includes notes, reading positions, seals, and the language setting. I’ll download it, change my note, and restore the file.

The website asks for confirmation before replacing the current journey. After I confirm, the original note returns.

This also lets a reader move their journey to another device by transferring the file. It’s a manual backup, so it doesn’t require an account or cloud sync.

## 5:05–5:40 · Yanbing · Phone layout and usability

【点击提示：点 Chapters，打开 My Hometown 的 Read again。打开 Chrome 开发者工具的设备工具栏，设为 390×844 竖屏，点 Section 2；之后关闭开发者工具。】

This is the responsive mobile preview. We improved the phone layout. The map now sits above the text, and the section buttons are easier to tap.

Readers can use the chapter directory, read, and write notes in portrait mode. The full atlas still uses landscape on a phone, with a link to keep reading through the directory.

We checked the reading flow in both languages and tested it across Chromium, Firefox, and WebKit.

## 5:40–6:45 · James and Yanbing · AI and contributions

【点击提示：切换到 GitHub 的 AI.txt 标签页，缓慢滚动展示 AI 用途、约 80% 和两人分工。】

James:

We used OpenAI Codex throughout development. It helped generate and revise React code, write tests, debug issues, and prepare the deployment. It also helped draft the eight guides and our documentation.

Our estimate is that about eighty percent of the application code was generated or reworked with AI assistance. This is a rough estimate. It doesn’t include the literary text, artwork, or geographic datasets.

I mainly handled AI-assisted programming and website development. I defined requirements, guided the changes, reviewed the results, and worked on debugging and publishing.

Yanbing:

I mainly worked on chapter topics, descriptions, reading prompts, and content organization. We both contributed to prototyping, user experience, UI design, and debugging.

Since the check-in, we each spent about four to five additional hours on the project. Those hours are separate from our earlier check-in work.

Together, we turned the reading flow into a fuller experience with better navigation, personal notes, portable progress, and phone support. Thank you for watching.

## 提交（不念）

录制后将视频命名为 `Group5_CS571_Bittersweet_Journey_Final.mp4`。本次要新录 final 视频，不使用旧的 4:03 check-in 视频。Canvas 用媒体上传提交一份小组视频，Comments 放网站、GitHub 和 AI.txt 链接。每个人还要独立提交 peer evaluation（占 0.5 分）。

- Website: https://james-fu9.github.io/CS571_bittersweet-journey/
- Repository: https://github.com/james-fu9/CS571_bittersweet-journey
- AI.txt: https://github.com/james-fu9/CS571_bittersweet-journey/blob/main/AI.txt
- Peer evaluation: https://forms.gle/fauHw7s9ix6GNsv77
