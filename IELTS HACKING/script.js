document.addEventListener('DOMContentLoaded', () => {
    // --- Cấu hình Game ---
    const INITIAL_LIVES = 3;
    const HIGH_SCORE_KEY = 'englishWordGameHighScore';
    const PARTICLE_COUNT = 15;
    const DIFFICULTY_SETTINGS = {
        easy:   { speed: 0.4, spawnInterval: 2200 },
        medium: { speed: 0.7, spawnInterval: 1700 },
        hard:   { speed: 1.0, spawnInterval: 1200 }
    };

    // --- Lấy các phần tử DOM ---
    const gameArea = document.getElementById('game-area');
    const gameHeader = document.querySelector('.game-header');
    const inputArea = document.querySelector('.input-area');
    const scoreValue = document.getElementById('score-value');
    const livesValue = document.getElementById('lives-value');
    const wordInput = document.getElementById('word-input');
    const settingsModal = document.getElementById('settings-modal');
    const gameOverModal = document.getElementById('game-over-modal');
    const startScreenModal = document.getElementById('start-screen-modal');
    const startButton = document.getElementById('start-button');
    const restartButton = document.getElementById('restart-button');
    const playGameButton = document.getElementById('play-game-button');
    const hintEnabledCheckbox = document.getElementById('hint-enabled-checkbox');
    const finalScore = document.getElementById('final-score');
    const startHighScoreEl = document.getElementById('start-high-score');
    const gameOverHighScoreEl = document.getElementById('game-over-high-score');
    const sfxCorrect = document.getElementById('sfx-correct');
    const sfxWrong = document.getElementById('sfx-wrong');
    const sfxGameOver = document.getElementById('sfx-gameover');


    // --- Trạng thái Game & Cài đặt ---
    let score, lives, activeWords, gameLoopId, wordSpawnerId;
    let isGameOver = true;
    let fallSpeed, spawnInterval, maxWordsOnScreen, showHintEnabled;
    let highScore = 0;
    
    // --- Hàm Game ---

    function playSound(audioEl) {
        audioEl.currentTime = 0;
        audioEl.play().catch(e => console.error("Audio play failed:", e));
    }

    function loadHighScore() {
        highScore = localStorage.getItem(HIGH_SCORE_KEY) || 0;
        startHighScoreEl.textContent = highScore;
        gameOverHighScoreEl.textContent = highScore;
    }

    function saveHighScore() {
        if (score > highScore) {
            highScore = score;
            localStorage.setItem(HIGH_SCORE_KEY, highScore);
            gameOverHighScoreEl.textContent = highScore;
        }
    }

    function applySettings() {
        const difficulty = document.querySelector('input[name="difficulty"]:checked').value;
        const settings = DIFFICULTY_SETTINGS[difficulty];
        fallSpeed = settings.speed;
        spawnInterval = settings.spawnInterval;
        maxWordsOnScreen = parseInt(document.getElementById('max-words-select').value, 10);
        showHintEnabled = hintEnabledCheckbox.checked;
    }

    function initGame() {
        applySettings();
        isGameOver = false;
        score = 0;
        lives = INITIAL_LIVES;
        activeWords = [];

        scoreValue.textContent = score;
        livesValue.textContent = lives;
        wordInput.disabled = false;
        wordInput.focus();

        gameArea.querySelectorAll('.falling-word, .particle').forEach(el => el.remove());

        gameOverModal.classList.remove('visible');
        settingsModal.classList.remove('visible');
        startScreenModal.classList.remove('visible');
        gameHeader.style.visibility = 'visible';
        inputArea.style.visibility = 'visible';
        
        if (showHintEnabled) {
            maxWordsOnScreen = 1; // Only one word at a time in hint mode
            spawnWord();
        }

        startGameLoop();
        startWordSpawner();
    }

    function startGameLoop() {
        if (isGameOver) return;
        
        function loop() {
            if (isGameOver) return;
            updateWords();
            gameLoopId = requestAnimationFrame(loop);
        }
        gameLoopId = requestAnimationFrame(loop);
    }

    function startWordSpawner() {
        if (showHintEnabled) {
            // Don't use interval spawner in hint mode
            if(wordSpawnerId) clearInterval(wordSpawnerId);
            return;
        }
        wordSpawnerId = setInterval(() => {
            if (!isGameOver && activeWords.length < maxWordsOnScreen) {
                spawnWord();
            }
        }, spawnInterval);
    }

    function spawnWord() {
        if (activeWords.length >= maxWordsOnScreen) return;

        const wordData = DICTIONARY[Math.floor(Math.random() * DICTIONARY.length)];
        
        const wordEl = document.createElement('div');
        wordEl.classList.add('falling-word');
        wordEl.textContent = wordData.vietnamese;
        
        const gameAreaWidth = gameArea.clientWidth;
        const textWidth = wordData.vietnamese.length * 12;
        
        const word = {
            ...wordData,
            element: wordEl,
            y: -30,
            x: Math.random() * (gameAreaWidth - textWidth - 20) + 10
        };
        
        word.element.style.transform = `translate(${word.x}px, ${word.y}px)`;
        
        activeWords.push(word);
        gameArea.appendChild(wordEl);

        if (showHintEnabled) {
            wordInput.value = word.english;
        }
    }

    function updateWords() {
        const gameAreaHeight = gameArea.clientHeight;
        const dangerZone = gameAreaHeight - 60;

        for (let i = activeWords.length - 1; i >= 0; i--) {
            const word = activeWords[i];
            word.y += fallSpeed;
            
            if (word.y > dangerZone) {
                removeWord(word, false);
                lives--;
                livesValue.textContent = lives;

                if (showHintEnabled) {
                    spawnWord(); // Spawn next hint immediately
                }

                if (lives <= 0) {
                    endGame();
                    return;
                }
            } else {
                word.element.style.transform = `translate(${word.x}px, ${word.y}px)`;
            }
        }
    }
    
    function createParticles(x, y) {
        for (let i = 0; i < PARTICLE_COUNT; i++) {
            const p = document.createElement('div');
            p.classList.add('particle');
            gameArea.appendChild(p);

            const angle = Math.random() * 360;
            const velocity = Math.random() * 50 + 50;
            const tx = Math.cos(angle * Math.PI / 180) * velocity;
            const ty = Math.sin(angle * Math.PI / 180) * velocity;

            p.style.left = `${x}px`;
            p.style.top = `${y}px`;

            p.animate([
                { transform: 'translate(0, 0) scale(1)', opacity: 1 },
                { transform: `translate(${tx}px, ${ty}px) scale(0)`, opacity: 0 }
            ], {
                duration: 600 + Math.random() * 400,
                easing: 'ease-out'
            }).onfinish = () => p.remove();
        }
    }

    function removeWord(word, wasCorrect) {
        if (wasCorrect) {
            const rect = word.element.getBoundingClientRect();
            const gameRect = gameArea.getBoundingClientRect();
            const centerX = (rect.left - gameRect.left) + rect.width / 2;
            const centerY = (rect.top - gameRect.top) + rect.height / 2;
            
            createParticles(centerX, centerY);
            word.element.remove();
        } else {
            word.element.remove();
        }
        activeWords = activeWords.filter(w => w !== word);
    }

    function checkInput() {
        const inputValue = wordInput.value.trim().toLowerCase();
        if (!inputValue) return;

        let foundWord = null;
        for(let i = 0; i < activeWords.length; i++) {
            if(activeWords[i].english === inputValue) {
                if(!foundWord || activeWords[i].y > foundWord.y) {
                   foundWord = activeWords[i];
                }
            }
        }

        if (foundWord) {
            playSound(sfxCorrect);
            removeWord(foundWord, true);
            score++;
            scoreValue.textContent = score;
            wordInput.value = '';

            if (showHintEnabled) {
                spawnWord(); // Spawn next hint immediately
            }
        } else {
            // In hint mode, don't penalize for wrong typing, just wait for correct word
            if (!showHintEnabled) {
                playSound(sfxWrong);
                wordInput.classList.add('shake');
                setTimeout(() => wordInput.classList.remove('shake'), 500);
            }
        }
    }

    function showStartScreen() {
        startScreenModal.classList.add('visible');
        gameHeader.style.visibility = 'hidden';
        inputArea.style.visibility = 'hidden';
    }

    function showSettings() {
        settingsModal.classList.add('visible');
        gameHeader.style.visibility = 'hidden';
        inputArea.style.visibility = 'hidden';
    }

    function endGame() {
        isGameOver = true;
        playSound(sfxGameOver);
        wordInput.disabled = true;
        wordInput.value = '';

        cancelAnimationFrame(gameLoopId);
        clearInterval(wordSpawnerId);
        
        finalScore.textContent = score;
        saveHighScore();
        gameOverModal.classList.add('visible');
    }
    
    // --- Khởi tạo & Event Listeners ---
    loadHighScore();

    wordInput.addEventListener('keyup', (e) => {
        if (e.key === 'Enter') {
            checkInput();
        }
    });
    
    playGameButton.addEventListener('click', () => {
        startScreenModal.classList.remove('visible');
        showSettings();
    });

    startButton.addEventListener('click', initGame);
    
    restartButton.addEventListener('click', () => {
        gameOverModal.classList.remove('visible');
        showSettings();
    });

    showStartScreen(); // Hiển thị màn hình bắt đầu lúc đầu
});
