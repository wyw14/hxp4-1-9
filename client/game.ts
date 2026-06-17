type Color = 'red' | 'yellow' | 'blue' | 'green';

const COLORS: Color[] = ['red', 'yellow', 'blue', 'green'];
const COLOR_NAMES: Record<Color, string> = {
  red: '红色',
  yellow: '黄色',
  blue: '蓝色',
  green: '绿色',
};

interface HighScoreResponse {
  highScore: number;
  isNewRecord?: boolean;
}

interface MistakeRecord {
  id: string;
  sequence: Color[];
  failedAt: number;
  wrongColor: Color;
  expectedColor: Color;
}

interface MistakesResponse {
  mistakes: MistakeRecord[];
}

class ColorMemoryGame {
  private sequence: Color[] = [];
  private playerIndex: number = 0;
  private isPlaying: boolean = false;
  private isShowingSequence: boolean = false;
  private level: number = 0;
  private highScore: number = 0;
  private isPracticeMode: boolean = false;
  private practiceSequence: Color[] | null = null;

  private readonly buttons: NodeListOf<HTMLButtonElement>;
  private readonly startBtn: HTMLButtonElement;
  private readonly currentLevelEl: HTMLElement;
  private readonly highScoreEl: HTMLElement;
  private readonly gameStatusEl: HTMLElement;
  private readonly mistakesBtn: HTMLButtonElement;
  private readonly exitPracticeBtn: HTMLButtonElement;
  private readonly practiceModeIndicator: HTMLElement;
  private readonly modal: HTMLElement;
  private readonly closeModalBtn: HTMLButtonElement;
  private readonly clearMistakesBtn: HTMLButtonElement;
  private readonly mistakesListEl: HTMLElement;

  private readonly lightOnDuration: number = 600;
  private readonly lightOffDuration: number = 300;

  constructor() {
    this.buttons = document.querySelectorAll('.color-btn');
    this.startBtn = document.getElementById('start-btn') as HTMLButtonElement;
    this.currentLevelEl = document.getElementById('current-level') as HTMLElement;
    this.highScoreEl = document.getElementById('high-score') as HTMLElement;
    this.gameStatusEl = document.getElementById('game-status') as HTMLElement;
    this.mistakesBtn = document.getElementById('mistakes-btn') as HTMLButtonElement;
    this.exitPracticeBtn = document.getElementById('exit-practice-btn') as HTMLButtonElement;
    this.practiceModeIndicator = document.getElementById('practice-mode-indicator') as HTMLElement;
    this.modal = document.getElementById('mistakes-modal') as HTMLElement;
    this.closeModalBtn = document.getElementById('close-modal-btn') as HTMLButtonElement;
    this.clearMistakesBtn = document.getElementById('clear-mistakes-btn') as HTMLButtonElement;
    this.mistakesListEl = document.getElementById('mistakes-list') as HTMLElement;

    this.init();
  }

  private async init(): Promise<void> {
    this.setupEventListeners();
    await this.fetchHighScore();
  }

  private setupEventListeners(): void {
    this.startBtn.addEventListener('click', () => this.startGame());

    this.buttons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const color = (e.target as HTMLButtonElement).dataset.color as Color;
        this.handlePlayerInput(color);
      });
    });

    this.mistakesBtn.addEventListener('click', () => this.openMistakesModal());
    this.closeModalBtn.addEventListener('click', () => this.closeMistakesModal());
    this.clearMistakesBtn.addEventListener('click', () => this.clearAllMistakes());
    this.exitPracticeBtn.addEventListener('click', () => this.exitPracticeMode());

    this.modal.addEventListener('click', (e) => {
      if (e.target === this.modal) {
        this.closeMistakesModal();
      }
    });
  }

  private async fetchHighScore(): Promise<void> {
    try {
      const response = await fetch('/api/highscore');
      const data = await response.json() as HighScoreResponse;
      this.highScore = data.highScore;
      this.highScoreEl.textContent = this.highScore.toString();
    } catch (error) {
      console.error('获取最高分失败:', error);
    }
  }

  private async saveHighScore(score: number): Promise<void> {
    try {
      const response = await fetch('/api/highscore', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ score }),
      });
      const data = await response.json() as HighScoreResponse;
      this.highScore = data.highScore;
      this.highScoreEl.textContent = this.highScore.toString();

      if (data.isNewRecord) {
        this.showStatus('🎉 新纪录！', 'success');
      }
    } catch (error) {
      console.error('保存最高分失败:', error);
    }
  }

  private async saveMistake(sequence: Color[], wrongColor: Color, expectedColor: Color): Promise<void> {
    try {
      await fetch('/api/mistakes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ sequence, wrongColor, expectedColor }),
      });
    } catch (error) {
      console.error('保存错题失败:', error);
    }
  }

  private async fetchMistakes(): Promise<MistakeRecord[]> {
    try {
      const response = await fetch('/api/mistakes');
      const data = await response.json() as MistakesResponse;
      return data.mistakes;
    } catch (error) {
      console.error('获取错题本失败:', error);
      return [];
    }
  }

  private async deleteMistake(id: string): Promise<void> {
    try {
      await fetch(`/api/mistakes/${id}`, {
        method: 'DELETE',
      });
    } catch (error) {
      console.error('删除错题失败:', error);
    }
  }

  private async clearAllMistakes(): Promise<void> {
    if (!confirm('确定要清空所有错题吗？此操作不可恢复。')) return;
    try {
      await fetch('/api/mistakes', {
        method: 'DELETE',
      });
      await this.renderMistakesList();
    } catch (error) {
      console.error('清空错题本失败:', error);
    }
  }

  private async openMistakesModal(): Promise<void> {
    await this.renderMistakesList();
    this.modal.style.display = 'block';
  }

  private closeMistakesModal(): void {
    this.modal.style.display = 'none';
  }

  private async renderMistakesList(): Promise<void> {
    const mistakes = await this.fetchMistakes();

    if (mistakes.length === 0) {
      this.mistakesListEl.innerHTML = '<div class="empty-mistakes">暂无错题记录</div>';
      return;
    }

    this.mistakesListEl.innerHTML = mistakes.map(mistake => {
      const date = new Date(mistake.failedAt);
      const dateStr = `${date.getMonth() + 1}/${date.getDate()} ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
      const sequenceHtml = mistake.sequence.map((c, i) =>
        `<span class="seq-color ${c}" title="${COLOR_NAMES[c]}">${i + 1}</span>`
      ).join('');

      return `
        <div class="mistake-item" data-id="${mistake.id}">
          <div class="mistake-header">
            <span class="mistake-date">${dateStr}</span>
            <span class="mistake-length">序列长度: ${mistake.sequence.length}</span>
          </div>
          <div class="mistake-info">
            <span>点错: <span class="color-tag ${mistake.wrongColor}">${COLOR_NAMES[mistake.wrongColor]}</span></span>
            <span>应为: <span class="color-tag ${mistake.expectedColor}">${COLOR_NAMES[mistake.expectedColor]}</span></span>
          </div>
          <div class="mistake-sequence">
            <div class="sequence-label">失败序列:</div>
            <div class="sequence-colors">${sequenceHtml}</div>
          </div>
          <div class="mistake-actions">
            <button class="practice-btn" data-id="${mistake.id}">🔄 重新练习</button>
            <button class="delete-btn" data-id="${mistake.id}">🗑️ 删除</button>
          </div>
        </div>
      `;
    }).join('');

    this.mistakesListEl.querySelectorAll('.practice-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = (btn as HTMLButtonElement).dataset.id!;
        const mistake = mistakes.find(m => m.id === id);
        if (mistake) {
          this.startPractice(mistake.sequence);
        }
      });
    });

    this.mistakesListEl.querySelectorAll('.delete-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = (btn as HTMLButtonElement).dataset.id!;
        if (confirm('确定删除这条错题吗？')) {
          await this.deleteMistake(id);
          await this.renderMistakesList();
        }
      });
    });
  }

  private startGame(): void {
    this.isPracticeMode = false;
    this.practiceSequence = null;
    this.practiceModeIndicator.style.display = 'none';
    this.exitPracticeBtn.style.display = 'none';
    this.startBtn.style.display = '';

    this.sequence = [];
    this.playerIndex = 0;
    this.level = 0;
    this.isPlaying = true;
    this.currentLevelEl.textContent = '0';
    
    this.setButtonsDisabled(true);
    this.startBtn.disabled = true;
    
    this.showStatus('游戏开始！', 'playing');
    this.nextRound();
  }

  private startPractice(targetSequence: Color[]): void {
    this.closeMistakesModal();

    this.isPracticeMode = true;
    this.practiceSequence = [...targetSequence];
    this.practiceModeIndicator.style.display = '';
    this.exitPracticeBtn.style.display = '';
    this.startBtn.style.display = 'none';

    this.sequence = [...targetSequence];
    this.playerIndex = 0;
    this.level = targetSequence.length;
    this.isPlaying = true;
    this.currentLevelEl.textContent = this.level.toString();

    this.setButtonsDisabled(true);
    this.exitPracticeBtn.disabled = false;

    this.showStatus(`练习模式 - 共 ${targetSequence.length} 个序列`, 'playing');
    this.showSequence();
  }

  private exitPracticeMode(): void {
    this.isPlaying = false;
    this.isPracticeMode = false;
    this.practiceSequence = null;
    this.practiceModeIndicator.style.display = 'none';
    this.exitPracticeBtn.style.display = 'none';
    this.startBtn.style.display = '';
    this.startBtn.disabled = false;
    this.setButtonsDisabled(true);
    this.showStatus('已退出练习模式', '');
  }

  private nextRound(): void {
    this.level++;
    this.currentLevelEl.textContent = this.level.toString();
    this.playerIndex = 0;

    const randomColor = COLORS[Math.floor(Math.random() * COLORS.length)];
    this.sequence.push(randomColor);

    this.showStatus(`第 ${this.level} 关 - 记住序列`, 'playing');
    this.showSequence();
  }

  private async showSequence(): Promise<void> {
    this.isShowingSequence = true;
    this.setButtonsDisabled(true);

    await this.delay(500);

    for (let i = 0; i < this.sequence.length; i++) {
      const color = this.sequence[i];
      await this.lightUpButton(color);
      
      if (i < this.sequence.length - 1) {
        await this.delay(this.lightOffDuration);
      }
    }

    this.isShowingSequence = false;
    this.setButtonsDisabled(false);
    this.showStatus('请按顺序点击按钮', 'playing');
  }

  private async lightUpButton(color: Color): Promise<void> {
    const button = this.getButtonByColor(color);
    if (!button) return;

    button.classList.add('active');
    await this.delay(this.lightOnDuration);
    button.classList.remove('active');
  }

  private getButtonByColor(color: Color): HTMLButtonElement | null {
    return document.querySelector(`.color-btn[data-color="${color}"]`);
  }

  private async handlePlayerInput(color: Color): Promise<void> {
    if (!this.isPlaying || this.isShowingSequence) return;

    const expectedColor = this.sequence[this.playerIndex];
    const button = this.getButtonByColor(color);

    if (color === expectedColor) {
      button?.classList.add('correct');
      await this.delay(200);
      button?.classList.remove('correct');

      this.playerIndex++;

      if (this.playerIndex === this.sequence.length) {
        if (this.isPracticeMode) {
          this.showStatus('✅ 练习完成！序列全部正确', 'success');
          this.setButtonsDisabled(true);
          this.isPlaying = false;
          this.exitPracticeBtn.disabled = false;
        } else {
          this.showStatus('正确！准备下一关...', 'success');
          this.setButtonsDisabled(true);
          await this.delay(1000);
          this.nextRound();
        }
      }
    } else {
      button?.classList.add('wrong');
      await this.delay(500);
      button?.classList.remove('wrong');

      this.gameOver(color, expectedColor);
    }
  }

  private async gameOver(wrongColor: Color, expectedColor: Color): Promise<void> {
    this.isPlaying = false;
    this.setButtonsDisabled(true);

    const finalScore = this.isPracticeMode ? 0 : this.level - 1;

    if (this.isPracticeMode) {
      this.showStatus(`练习失败！点错了 ${COLOR_NAMES[wrongColor]}，应为 ${COLOR_NAMES[expectedColor]}`, 'gameover');
      this.exitPracticeBtn.disabled = false;
    } else {
      this.showStatus(`游戏结束！你完成了 ${finalScore} 关`, 'gameover');
      this.startBtn.disabled = false;
      await this.saveMistake([...this.sequence], wrongColor, expectedColor);

      if (finalScore > this.highScore) {
        await this.saveHighScore(finalScore);
      }
    }
  }

  private setButtonsDisabled(disabled: boolean): void {
    this.buttons.forEach(btn => {
      btn.disabled = disabled;
    });
  }

  private showStatus(message: string, type: 'playing' | 'gameover' | 'success' | '' = ''): void {
    this.gameStatusEl.textContent = message;
    this.gameStatusEl.className = 'game-status';
    if (type) {
      this.gameStatusEl.classList.add(type);
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

new ColorMemoryGame();
