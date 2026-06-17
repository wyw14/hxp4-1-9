import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';

type Color = 'red' | 'yellow' | 'blue' | 'green';

interface ScoreData {
  highScore: number;
}

interface MistakeRecord {
  id: string;
  sequence: Color[];
  failedAt: number;
  wrongColor: Color;
  expectedColor: Color;
}

const app = express();
const PORT = 42009;
const DATA_FILE = path.join(process.cwd(), 'server', 'data', 'scores.json');
const MISTAKES_FILE = path.join(process.cwd(), 'server', 'data', 'mistakes.json');

app.use(cors());
app.use(express.json());

const readScoreData = (): ScoreData => {
  const raw = fs.readFileSync(DATA_FILE, 'utf-8');
  return JSON.parse(raw);
};

const writeScoreData = (data: ScoreData): void => {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
};

const readMistakesData = (): MistakeRecord[] => {
  if (!fs.existsSync(MISTAKES_FILE)) {
    return [];
  }
  const raw = fs.readFileSync(MISTAKES_FILE, 'utf-8');
  return JSON.parse(raw);
};

const writeMistakesData = (data: MistakeRecord[]): void => {
  fs.writeFileSync(MISTAKES_FILE, JSON.stringify(data, null, 2), 'utf-8');
};

app.get('/api/highscore', (_req, res) => {
  try {
    const data = readScoreData();
    res.json({ highScore: data.highScore });
  } catch (error) {
    res.status(500).json({ error: '读取分数失败' });
  }
});

app.post('/api/highscore', (req, res) => {
  try {
    const { score } = req.body as { score?: number };

    if (typeof score !== 'number' || score < 0) {
      return res.status(400).json({ error: '无效的分数' });
    }

    const data = readScoreData();
    
    if (score > data.highScore) {
      data.highScore = score;
      writeScoreData(data);
      res.json({ highScore: data.highScore, isNewRecord: true });
    } else {
      res.json({ highScore: data.highScore, isNewRecord: false });
    }
  } catch (error) {
    res.status(500).json({ error: '保存分数失败' });
  }
});

app.get('/api/mistakes', (_req, res) => {
  try {
    const mistakes = readMistakesData();
    res.json({ mistakes });
  } catch (error) {
    res.status(500).json({ error: '读取错题本失败' });
  }
});

app.post('/api/mistakes', (req, res) => {
  try {
    const { sequence, wrongColor, expectedColor } = req.body as {
      sequence?: Color[];
      wrongColor?: Color;
      expectedColor?: Color;
    };

    if (!Array.isArray(sequence) || sequence.length === 0) {
      return res.status(400).json({ error: '无效的序列' });
    }
    if (!wrongColor || !expectedColor) {
      return res.status(400).json({ error: '缺少颜色信息' });
    }

    const mistakes = readMistakesData();
    const newMistake: MistakeRecord = {
      id: Date.now().toString() + Math.random().toString(36).slice(2, 8),
      sequence,
      failedAt: Date.now(),
      wrongColor,
      expectedColor,
    };
    mistakes.unshift(newMistake);
    if (mistakes.length > 50) {
      mistakes.length = 50;
    }
    writeMistakesData(mistakes);
    res.json({ mistake: newMistake });
  } catch (error) {
    res.status(500).json({ error: '保存错题失败' });
  }
});

app.delete('/api/mistakes/:id', (req, res) => {
  try {
    const { id } = req.params;
    const mistakes = readMistakesData();
    const filtered = mistakes.filter(m => m.id !== id);
    writeMistakesData(filtered);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: '删除错题失败' });
  }
});

app.delete('/api/mistakes', (_req, res) => {
  try {
    writeMistakesData([]);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: '清空错题本失败' });
  }
});

app.listen(PORT, () => {
  console.log(`服务器运行在 http://localhost:${PORT}`);
});
