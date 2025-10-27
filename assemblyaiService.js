const { AssemblyAI } = require('assemblyai');
require('dotenv').config();

const client = new AssemblyAI({
  apiKey: process.env.ASSEMBLYAI_API_KEY
});

async function transcribeAudio(audioFilePath) {
  try {
    console.log('Starting transcription...');
    
    const transcript = await client.transcripts.transcribe({
      audio: audioFilePath
    });

    if (transcript.status === 'error') {
      throw new Error(`Transcription failed: ${transcript.error}`);
    }

    return {
      text: transcript.text,
      duration: transcript.audio_duration,
      words: transcript.words ? transcript.words.length : 0
    };
  } catch (error) {
    console.error('Transcription error:', error);
    throw error;
  }
}

module.exports = { transcribeAudio };