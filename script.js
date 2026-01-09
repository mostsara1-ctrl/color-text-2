const mainInput = document.getElementById('mainInput');
const displayArea = document.getElementById('displayArea');
const colorFields = ['fatha', 'damma', 'kasra', 'sukun', 'sh_fatha', 'sh_damma', 'sh_kasra', 't_fatha', 't_damma', 't_kasra', 'mad', 'baseText'];

let mediaRecorder;
let audioChunks = [];
let lastRecordedAudio = null;
let currentPlayingAudio = null; 

function playSound(type) {
    const sounds = {
        click: 'https://www.soundjay.com/buttons/sounds/button-16.mp3',
        save: 'https://www.soundjay.com/buttons/sounds/button-3.mp3',
        delete: 'https://www.soundjay.com/buttons/sounds/button-10.mp3',
        switch: 'https://www.soundjay.com/buttons/sounds/button-11.mp3'
    };
    new Audio(sounds[type]).play();
}

function changeBackground() {
    playSound('switch');
    const val = document.getElementById('bgSelector').value;
    displayArea.classList.remove('bg-chalkboard', 'bg-notebook', 'bg-parchment', 'bg-darkboard');
    if (val !== 'default') displayArea.classList.add('bg-' + val);
}

function colorize() {
    const text = mainInput.value;
    const colors = {};
    colorFields.forEach(id => colors[id] = document.getElementById(id).value);
    const AR = { F:'\u064E', D:'\u064F', K:'\u0650', SU:'\u0652', TF:'\u064B', TD:'\u064C', TK:'\u064D', SH:'\u0651' };
    let html = "";
    const chars = Array.from(text);

    for (let i = 0; i < chars.length; i++) {
        let ch = chars[i], n1 = chars[i+1], n2 = chars[i+2];
        if (Object.values(AR).includes(ch)) continue;
        if (n1 === AR.SH) {
            let combo = n1;
            let shColor = (n2 === AR.D) ? colors.sh_damma : (n2 === AR.K) ? colors.sh_kasra : colors.sh_fatha;
            if (Object.values(AR).includes(n2)) { combo += n2; i++; }
            html += `<span style="color:${shColor}">${ch}${combo}</span>`;
            i++;
        } else if (n1 && Object.values(AR).includes(n1)) {
            let markColor = (n1===AR.F)?colors.fatha : (n1===AR.D)?colors.damma : (n1===AR.K)?colors.kasra : (n1===AR.SU)?colors.sukun : (n1===AR.TF)?colors.t_fatha : (n1===AR.TD)?colors.t_damma : colors.t_kasra;
            html += `<span style="color:${markColor}">${ch}${n1}</span>`;
            i++;
        } else if (['ا', 'و', 'ي', 'ى'].includes(ch) && (!n1 || !Object.values(AR).includes(n1))) {
            html += `<span style="color:${colors.mad}">${ch}</span>`;
        } else {
            html += `<span style="color:${colors.baseText}">${ch}</span>`;
        }
    }
    displayArea.innerHTML = html;
    displayArea.style.fontFamily = document.getElementById('fontFamily').value;
    displayArea.style.fontSize = document.getElementById('fontSize').value + 'px';
}

function speakText() {
    playSound('click');
    const btn = document.getElementById('speakBtn');
    if (window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
        btn.innerText = "استماع 🔊";
        colorize();
        return;
    }
    const originalHTML = displayArea.innerHTML;
    const text = displayArea.innerText;
    const words = text.split(/(\s+)/);
    displayArea.innerHTML = words.map(w => w.trim() ? `<span>${w}</span>` : w).join('');
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'ar-SA';
    utter.rate = parseFloat(document.getElementById('readSpeed').value);
    utter.onboundary = (event) => {
        if (event.name === 'word') {
            const spans = displayArea.querySelectorAll('span');
            const wordIndex = text.substring(0, event.charIndex).trim().split(/\s+/).length - (event.charIndex === 0 ? 1 : 0);
            spans.forEach((s, idx) => {
                if(idx === wordIndex) s.classList.add('highlight-word');
                else s.classList.remove('highlight-word');
            });
        }
    };
    utter.onstart = () => btn.innerText = "إيقاف 🛑";
    utter.onend = () => { btn.innerText = "استماع 🔊"; displayArea.innerHTML = originalHTML; };
    window.speechSynthesis.speak(utter);
}

async function toggleRecording() {
    const btn = document.getElementById('recordBtn');
    if (!mediaRecorder || mediaRecorder.state === "inactive") {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaRecorder = new MediaRecorder(stream);
        audioChunks = [];
        mediaRecorder.ondataavailable = e => audioChunks.push(e.data);
        mediaRecorder.onstop = () => {
            const blob = new Blob(audioChunks, { type: 'audio/wav' });
            const reader = new FileReader();
            reader.readAsDataURL(blob);
            reader.onloadend = () => lastRecordedAudio = reader.result;
            new Audio(URL.createObjectURL(blob)).play();
            alert("تم التسجيل! يمكنك الحفظ الآن.");
        };
        mediaRecorder.start();
        btn.innerText = "إيقاف ⏹️";
        btn.classList.add('pulse-active');
    } else {
        mediaRecorder.stop();
        btn.innerText = "تسجيل 🎤";
        btn.classList.remove('pulse-active');
    }
}

function saveToArchive() {
    playSound('save');
    let saved = JSON.parse(localStorage.getItem('myArchive') || '[]');
    saved.push({
        id: Date.now(),
        text: displayArea.innerText,
        html: displayArea.innerHTML,
        audio: lastRecordedAudio,
        date: new Date().toLocaleString('ar-EG')
    });
    localStorage.setItem('myArchive', JSON.stringify(saved));
    lastRecordedAudio = null;
    renderArchive();
}

function renderArchive() {
    const container = document.getElementById('archiveContainer');
    let saved = JSON.parse(localStorage.getItem('myArchive') || '[]');
    container.innerHTML = saved.map(item => `
        <div class="archive-card fade-in-text">
            <small>📅 ${item.date || ''}</small>
            <p>${item.text.substring(0,30)}...</p>
            <button class="btn btn-blue" onclick="restore('${item.id}')">فتح</button>
            ${item.audio ? `<button id="btn-audio-${item.id}" class="btn btn-orange" onclick="playArchivedAudio('${item.id}')">صوت 🔊</button>` : ''}
            <button class="btn btn-red" onclick="deleteItem('${item.id}')">حذف</button>
        </div>
    `).reverse().join('');
}

window.playArchivedAudio = id => {
    const btn = document.getElementById(`btn-audio-${id}`);
    if (currentPlayingAudio && !currentPlayingAudio.paused) {
        const isSame = currentPlayingAudio.dataset.playingId === id;
        currentPlayingAudio.pause();
        currentPlayingAudio.currentTime = 0;
        document.querySelectorAll('[id^="btn-audio-"]').forEach(b => {
            b.innerText = "صوت 🔊";
            b.classList.remove('pulse-active');
        });
        if (isSame) { currentPlayingAudio = null; return; }
    }
    const item = JSON.parse(localStorage.getItem('myArchive')).find(i => i.id == id);
    if(item.audio) {
        currentPlayingAudio = new Audio(item.audio);
        currentPlayingAudio.dataset.playingId = id;
        currentPlayingAudio.play();
        btn.innerText = "إيقاف 🛑";
        btn.classList.add('pulse-active');
        currentPlayingAudio.onended = () => {
            btn.innerText = "صوت 🔊";
            btn.classList.remove('pulse-active');
            currentPlayingAudio = null;
        };
    }
}

window.deleteItem = id => {
    let saved = JSON.parse(localStorage.getItem('myArchive')).filter(i => i.id != id);
    localStorage.setItem('myArchive', JSON.stringify(saved));
    renderArchive();
}

window.restore = id => {
    const item = JSON.parse(localStorage.getItem('myArchive')).find(i => i.id == id);
    displayArea.innerHTML = item.html;
    mainInput.value = item.text;
    displayArea.classList.add('fade-in-text');
    setTimeout(() => displayArea.classList.remove('fade-in-text'), 800);
}

function openIndependent() {
    playSound('switch');
    const win = window.open('', '_blank');
    const fontFamily = window.getComputedStyle(displayArea).fontFamily;
    const fontSize = window.getComputedStyle(displayArea).fontSize;
    const content = displayArea.innerHTML;
    win.document.write(`
        <html dir="rtl">
        <head>
            <title>معاينة النص</title>
            <link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@400;700&family=Amiri&display=swap" rel="stylesheet">
            <style>
                body { padding: 50px; text-align: right; font-family: ${fontFamily}; font-size: ${fontSize}; line-height: 2.5; background: white; }
                span { display: inline; } div { unicode-bidi: isolate; }
            </style>
        </head>
        <body><div class="fade-in-text">${content}</div></body>
        </html>
    `);
    win.document.close();
}

async function handleImage(event) {
    const file = event.target.files[0];
    if(!file) return;
    mainInput.value = "جاري المعالجة... ⏳";
    const result = await Tesseract.recognize(file, 'ara');
    mainInput.value = result.data.text;
    colorize();
}

mainInput.oninput = colorize;
document.getElementById('fontSize').oninput = function() { 
    document.getElementById('sizeLabel').innerText = this.value; 
    colorize(); 
};
document.getElementById('nightModeBtn').onclick = () => document.body.classList.toggle('dark');
window.onload = () => { renderArchive(); colorize(); };