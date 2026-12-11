// Emoji offered as workspace icons. These are ordinary characters, drawn by
// the system's own emoji font; any other emoji can be typed or pasted.

const SETS = [
  ["Work", "💼📁📂🗂️📋📌📎✏️📝📊📈📉🗓️📅⏰📣💡🔍🔒🔑🧰🛠️⚙️🧪🔬🧮💻🖥️⌨️🖨️📱☎️✉️📧📦🏷️🧾💳💰💵🏦🏢🏭🎯🚀⚖️"],
  ["Home", "🏠🏡🏘️🛋️🛏️🚿🧹🧺🧼🪴🌱🔧🪛🧯🚗🚙🛻🚲🛒🧸👶🍼👨‍👩‍👧👪🐶🐱🐾🧑‍🍳🍳🍽️☕🍷🧁🎂🎁🕯️🗝️📮"],
  ["Learning", "📚📖📕📗📘📙📓📰🗞️🎓🏫✍️🧠💬🗣️🌍🌎🌏🗺️🧭🔭🧬⚗️📐📏🔢🔤🈴✡️✝️☪️🕉️☯️🕍⛪🕌"],
  ["Fun", "🎬🎥📺🎮🕹️🎲🧩♟️🎧🎵🎶🎸🎹🥁🎤🎨🖌️📷📸🎭🎪🎟️⚽🏀🏈⚾🎾🏐🏓⛳🏊🚴🏃🧘🏋️⛷️🏂🎣⛺🏕️🥾"],
  ["Travel", "✈️🛫🧳🗽🗼🏰🏝️🏖️⛰️🏔️🌋🏜️🌅🌄🌇🌉🚆🚄🚌🚕🚢⛵🚁🛸🏨🗿🎡🎢⛱️🧭"],
  ["Nature", "🌞🌙⭐🌟☁️🌧️⛈️❄️🔥💧🌊🌈🌸🌺🌻🌹🌷🌿🍀🍁🍂🌲🌳🌴🌵🍄🐑🐄🐂🐎🐖🐐🐓🦆🦉🦊🐻🐼🐨🦁🐯🐸🐢🐝🦋🐠🐬🐳"],
  ["Food", "🍎🍊🍋🍌🍉🍇🍓🫐🍑🥑🥕🌽🥦🧄🧅🍞🥐🧀🥚🥓🍔🍕🌭🌮🌯🍣🍜🍝🍲🥗🍿🍩🍪🍫🍦🍵🧃🍺🍸🥂"],
  ["Symbols", "❤️🧡💛💚💙💜🖤🤍🤎💔✨⚡💥💫🎉🎊✅❌❓❗⚠️🚫♻️🔔🔖🏁🚩🏳️‍🌈👀👋👍🙏💪🧑‍💻🤖👻💀👽🤡😀😎🤔😴🥳"],
];

const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
export const firstEmoji = (text) => [...segmenter.segment((text || "").trim())][0]?.segment || "";
export const EMOJI = SETS.map(([name, chars]) => ({ name, items: [...segmenter.segment(chars)].map((s) => s.segment) }));
