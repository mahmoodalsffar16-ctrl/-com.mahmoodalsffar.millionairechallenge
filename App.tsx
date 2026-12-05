import React, { useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAudioPlayer } from 'expo-audio';
import { SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { QUESTIONS } from './src/data/questions';
import { createAudiencePoll, createClassicRun, getSafePrize, nextEndlessQuestion, nextQuestionAtDifficulty, PRIZE_LADDER } from './src/engine/game';
import { GameMode, Language, Question } from './src/types/game';

const GOLD = '#F5C65B';
const BG = '#070D25';
const PANEL = '#111C42';
const BLUE = '#233A78';

export default function App() {
  const countdownPlayer = useAudioPlayer('https://actions.google.com/sounds/v1/alarms/beep_short.ogg');
  const [language, setLanguage] = useState<Language>('ar');
  const [screen, setScreen] = useState<'home' | 'mode' | 'game' | 'result'>('home');
  const [mode, setMode] = useState<GameMode>('classic');
  const [run, setRun] = useState<Question[]>([]);
  const [usedIds, setUsedIds] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [locked, setLocked] = useState(false);
  const [correct, setCorrect] = useState(0);
  const [timeLeft, setTimeLeft] = useState(20);
  const [timedOut, setTimedOut] = useState(false);
  const [lifelines, setLifelines] = useState({ fifty: true, audience: true, switch: true });
  const isAr = language === 'ar';
  const t = (ar: string, en: string) => isAr ? ar : en;
  const question = run[index];
  const progress = mode === 'classic' ? `${index + 1}/15` : `${correct} ${t('إجابة صحيحة','correct')}`;
  const ladder = useMemo(() => [...PRIZE_LADDER].reverse(), []);
  const questionPrize = PRIZE_LADDER[Math.min(mode === 'classic' ? index : correct, PRIZE_LADDER.length - 1)];

  function start(nextMode: GameMode) {
    setMode(nextMode);
    const firstRun = nextMode === 'classic' ? createClassicRun(QUESTIONS) : [];
    const firstQuestion = nextMode === 'classic' ? firstRun[0] : nextEndlessQuestion(QUESTIONS, [], 0);
    setRun(nextMode === 'classic' ? firstRun : firstQuestion ? [firstQuestion] : []);
    setUsedIds(firstQuestion ? [firstQuestion.id] : []);
    setIndex(0); setSelected(null); setLocked(false); setCorrect(0); setTimeLeft(20); setTimedOut(false);
    setLifelines({ fifty: true, audience: true, switch: true });
    setScreen('game');
  }

  function answer(choice: number) {
    if (locked || !question) return;
    setSelected(choice);
    setTimedOut(false);
    setLocked(true);
    if (choice === question.answerIndex) setCorrect(value => value + 1);
  }

  function continueGame() {
    if (!question) return;
    if (timedOut || selected === null) { finishGame(); return; }
    const isCorrect = selected === question.answerIndex;
    if (!isCorrect) { finishGame(); return; }
    if (mode === 'classic' && index === 14) { finishGame(); return; }
    if (mode === 'classic') setIndex(value => value + 1);
    else {
      const next = nextEndlessQuestion(QUESTIONS, usedIds, correct);
      if (next) { setRun(value => [...value, next]); setIndex(value => value + 1); setUsedIds(value => [...value, next.id]); }
    }
    setSelected(null); setLocked(false); setTimedOut(false); setTimeLeft(20); setHiddenOptions([]); setPollShown(false); setPollResults([]);
  }

  function useFifty() {
    if (!lifelines.fifty || !question || locked) return;
    setLifelines(value => ({ ...value, fifty: false }));
    // The first incorrect option indices are hidden for this question only.
    const wrong = [0,1,2,3].filter(i => i !== question.answerIndex);
    setHiddenOptions(wrong.slice(0, 2));
  }
  const [hiddenOptions, setHiddenOptions] = useState<number[]>([]);
  const [pollShown, setPollShown] = useState(false);
  const [pollResults, setPollResults] = useState<number[]>([]);
  const [bestScore, setBestScore] = useState(0);
  const [gamesPlayed, setGamesPlayed] = useState(0);

  useEffect(() => {
    if (screen !== 'game' || locked) return;
    if (timeLeft <= 0) {
      setTimedOut(true);
      setLocked(true);
      return;
    }
    const timer = setTimeout(() => setTimeLeft(value => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [screen, index, locked, timeLeft]);

  // Play a short, soft tick during the final five seconds only.
  useEffect(() => {
    if (screen !== 'game' || locked || timeLeft < 1 || timeLeft > 5) return;
    countdownPlayer.volume = timeLeft === 1 ? 0.55 : 0.32;
    countdownPlayer.seekTo(0).then(() => countdownPlayer.play()).catch(() => undefined);
  }, [screen, locked, timeLeft, countdownPlayer]);

  // Briefly show the correct-answer feedback, then move straight to the next question.
  useEffect(() => {
    if (screen !== 'game' || !locked || timedOut || selected === null || !question) return;
    if (selected !== question.answerIndex) return;
    const advance = setTimeout(() => continueGame(), 1100);
    return () => clearTimeout(advance);
  }, [screen, locked, timedOut, selected, index]);

  useEffect(() => {
    AsyncStorage.getItem('millionaire-stats-v1').then(raw => {
      if (raw) {
        const saved = JSON.parse(raw);
        setBestScore(Number(saved.bestScore) || 0);
        setGamesPlayed(Number(saved.gamesPlayed) || 0);
      }
    }).catch(() => undefined);
  }, []);

  function finishGame() {
    setScreen('result');
    const nextBest = Math.max(bestScore, correct);
    const nextGames = gamesPlayed + 1;
    setBestScore(nextBest);
    setGamesPlayed(nextGames);
    AsyncStorage.setItem('millionaire-stats-v1', JSON.stringify({ bestScore: nextBest, gamesPlayed: nextGames })).catch(() => undefined);
  }

  function askAudience() {
    if (!lifelines.audience || locked || !question) return;
    setLifelines(v => ({ ...v, audience: false }));
    setPollResults(createAudiencePoll(question.answerIndex));
    setPollShown(true);
  }

  function switchQuestion() {
    if (!lifelines.switch || locked) return;
    setLifelines(value => ({ ...value, switch: false }));
    const replacement = mode === 'classic'
      ? nextQuestionAtDifficulty(QUESTIONS, usedIds, question?.difficulty ?? 1)
      : nextEndlessQuestion(QUESTIONS, usedIds, correct);
    if (replacement) {
      if (mode === 'classic') { const nextRun = [...run]; nextRun[index] = replacement; setRun(nextRun); }
      else { const nextRun = [...run]; nextRun[index] = replacement; setRun(nextRun); }
      setUsedIds(value => [...value, replacement.id]);
    }
    setHiddenOptions([]);
  }

  function goHome() { setScreen('home'); setHiddenOptions([]); setPollShown(false); setPollResults([]); }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor={BG} />
      <ScrollView contentContainerStyle={[styles.container, { direction: isAr ? 'rtl' : 'ltr' }]}>
        <View style={styles.topbar}>
          <Text style={styles.brand}>MILLIONAIRE<Text style={{ color: GOLD }}>+</Text></Text>
          <TouchableOpacity style={styles.lang} onPress={() => setLanguage(isAr ? 'en' : 'ar')}><Text style={styles.langText}>{isAr ? 'EN' : 'عربي'}</Text></TouchableOpacity>
        </View>

        {screen === 'home' && <View style={styles.center}>
          <View style={styles.orbit}><Text style={styles.trophy}>♛</Text></View>
          <Text style={styles.heroTitle}>{t('تحدّي المليون','MILLIONAIRE CHALLENGE')}</Text>
          <Text style={styles.subtitle}>{t('اختبر معلوماتك… واصعد إلى القمة','Test your knowledge. Climb to the top.')}</Text>
          <TouchableOpacity style={styles.primary} onPress={() => setScreen('mode')}><Text style={styles.primaryText}>{t('ابدأ اللعب','PLAY NOW')}  ›</Text></TouchableOpacity>
          <View style={styles.featureRow}><Text style={styles.feature}>{t('✦  15 سؤالاً','✦  15 QUESTIONS')}</Text><Text style={styles.feature}>{t('✦  مساعدات','✦  LIFELINES')}</Text></View>
          <Text style={styles.footer}>{t('الجولات المكتملة','GAMES PLAYED')}: {gamesPlayed}  ·  {t('أفضل نتيجة','BEST SCORE')}: {bestScore}</Text>
        </View>}

        {screen === 'mode' && <View style={styles.center}>
          <Text style={styles.sectionTitle}>{t('اختر طريقة اللعب','CHOOSE YOUR MODE')}</Text>
          <TouchableOpacity style={styles.modeCard} onPress={() => start('classic')}><Text style={styles.modeIcon}>🏆</Text><View style={{ flex: 1 }}><Text style={styles.modeTitle}>{t('المسابقة الكلاسيكية','CLASSIC CHALLENGE')}</Text><Text style={styles.modeDesc}>{t('15 سؤالاً وجائزة كبرى','15 questions · Grand prize')}</Text></View><Text style={styles.chevron}>›</Text></TouchableOpacity>
          <TouchableOpacity style={styles.modeCard} onPress={() => start('endless')}><Text style={styles.modeIcon}>♾️</Text><View style={{ flex: 1 }}><Text style={styles.modeTitle}>{t('التحدي المستمر','ENDLESS CHALLENGE')}</Text><Text style={styles.modeDesc}>{t('استمر بالإجابة واجمع النقاط','Keep answering and build your streak')}</Text></View><Text style={styles.chevron}>›</Text></TouchableOpacity>
          <TouchableOpacity onPress={goHome} style={styles.back}><Text style={styles.backText}>{t('رجوع','BACK')}</Text></TouchableOpacity>
        </View>}

        {screen === 'game' && question && <View style={styles.gameWrap}>
          <View style={styles.gameMeta}><Text style={styles.metaText}>{mode === 'classic' ? t('السؤال','QUESTION') : t('التحدي المستمر','ENDLESS')}</Text><Text style={styles.metaText}>{progress}</Text></View>
          <View style={styles.statusRow}><Text style={[styles.timer, timeLeft <= 5 && styles.timerUrgent]}>{t('الوقت','TIME')}: {timeLeft}s</Text><Text style={styles.rewardPreview}>{t('الجائزة عند الإجابة الصحيحة','CORRECT ANSWER PRIZE')}: {questionPrize.toLocaleString(isAr ? 'ar' : 'en')}</Text></View>
          {mode === 'classic' && <View style={styles.ladder}><Text style={styles.ladderLabel}>{t('سلم الجوائز','PRIZE LADDER')}</Text><View style={styles.ladderGrid}>{ladder.map((prize, i) => <Text key={prize} style={[styles.ladderStep, 14 - i === index ? styles.activeStep : null]}>{15 - i}.  {prize.toLocaleString(isAr ? 'ar' : 'en')} </Text>)}</View></View>}
          <View style={styles.questionPanel}><Text style={styles.category}>{question.category[language]}</Text><Text style={styles.question}>{question.prompt[language]}</Text></View>
          <View style={styles.answers}>{question.options.map((option, i) => {
            const isCorrect = locked && i === question.answerIndex;
            const isWrong = locked && selected === i && i !== question.answerIndex;
            if (hiddenOptions.includes(i)) return <View key={i} style={[styles.answer, styles.hidden]}><Text style={styles.answerText}> </Text></View>;
            return <TouchableOpacity key={i} disabled={locked} onPress={() => answer(i)} style={[styles.answer, selected === i && styles.selectedAnswer, isCorrect && styles.correctAnswer, isWrong && styles.wrongAnswer]}><Text style={styles.answerLetter}>{String.fromCharCode(65 + i)}</Text><Text style={styles.answerText}>{option[language]}</Text></TouchableOpacity>;
          })}</View>
          <View style={styles.tools}><TouchableOpacity disabled={!lifelines.fifty || locked} onPress={useFifty} style={[styles.tool, !lifelines.fifty && styles.toolUsed]}><Text style={styles.toolIcon}>½</Text><Text style={styles.toolText}>50:50</Text></TouchableOpacity><TouchableOpacity disabled={!lifelines.audience || locked} onPress={askAudience} style={[styles.tool, !lifelines.audience && styles.toolUsed]}><Text style={styles.toolIcon}>▥</Text><Text style={styles.toolText}>{t('الجمهور','POLL')}</Text></TouchableOpacity><TouchableOpacity disabled={!lifelines.switch || locked} onPress={switchQuestion} style={[styles.tool, !lifelines.switch && styles.toolUsed]}><Text style={styles.toolIcon}>↻</Text><Text style={styles.toolText}>{t('تبديل','SWAP')}</Text></TouchableOpacity></View>
          {pollShown && <View style={styles.pollBox}><Text style={styles.feedbackText}>{t('نتيجة تصويت الجمهور (تجريبية)','AUDIENCE POLL (DEMO)')}</Text>{question.options.map((option, i) => <Text key={i} style={styles.pollLine}>{String.fromCharCode(65+i)} · {option[language]}  {pollResults[i] ?? 0}%</Text>)}</View>}
          {locked && <View style={styles.feedback}><Text style={styles.feedbackText}>{timedOut ? t('انتهى الوقت!','TIME IS UP!') : selected === question.answerIndex ? t('إجابة صحيحة! أحسنت','CORRECT! WELL DONE') : t('إجابة غير صحيحة','INCORRECT ANSWER')}</Text>{!timedOut && selected === question.answerIndex && <Text style={styles.rewardWon}>{t('ربحت','YOU WON')}: {questionPrize.toLocaleString(isAr ? 'ar' : 'en')}</Text>}<Text style={styles.explanation}>{question.explanation[language]}</Text><TouchableOpacity style={styles.primary} onPress={continueGame}><Text style={styles.primaryText}>{t('متابعة','CONTINUE')} ›</Text></TouchableOpacity></View>}
        </View>}

        {screen === 'result' && <View style={styles.center}><Text style={styles.trophy}>🏆</Text><Text style={styles.heroTitle}>{t('انتهت الجولة','ROUND COMPLETE')}</Text><Text style={styles.resultScore}>{correct}</Text><Text style={styles.subtitle}>{t('إجابات صحيحة','CORRECT ANSWERS')}</Text><Text style={styles.prize}>{mode === 'classic' ? t('الجائزة المستحقة','PRIZE WON') : t('النقاط المكتسبة','POINTS EARNED')}: {(mode === 'classic' ? getSafePrize(correct) : correct * 100).toLocaleString(isAr ? 'ar' : 'en')}</Text><Text style={styles.explanation}>{t('أفضل نتيجة','BEST SCORE')}: {Math.max(bestScore, correct)}  ·  {t('الجولات المكتملة','GAMES PLAYED')}: {gamesPlayed}</Text><TouchableOpacity style={styles.primary} onPress={() => start(mode)}><Text style={styles.primaryText}>{t('العب مرة أخرى','PLAY AGAIN')}</Text></TouchableOpacity><TouchableOpacity onPress={goHome} style={styles.back}><Text style={styles.backText}>{t('الرئيسية','HOME')}</Text></TouchableOpacity></View>}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:{flex:1,backgroundColor:BG}, statusRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:12,gap:8},timer:{color:'#45D69A',fontSize:15,fontWeight:'900'},timerUrgent:{color:'#F16B75'},rewardPreview:{color:GOLD,fontSize:12,fontWeight:'900',flexShrink:1,textAlign:'right'},rewardWon:{color:'#45D69A',fontSize:18,fontWeight:'900',marginTop:8},  container:{flexGrow:1,padding:20,paddingBottom:40}, topbar:{height:48,flexDirection:'row',alignItems:'center',justifyContent:'space-between'}, brand:{color:'#F6F3EA',fontSize:17,fontWeight:'900',letterSpacing:2}, lang:{borderWidth:1,borderColor:'#53618B',borderRadius:18,paddingVertical:7,paddingHorizontal:14},langText:{color:GOLD,fontWeight:'800'}, center:{flex:1,justifyContent:'center',alignItems:'center',paddingVertical:34},orbit:{width:170,height:170,borderRadius:85,borderWidth:2,borderColor:GOLD,backgroundColor:'#111B3E',alignItems:'center',justifyContent:'center',marginBottom:28,shadowColor:GOLD,shadowOpacity:.35,shadowRadius:24,elevation:10},trophy:{fontSize:66,color:GOLD,marginBottom:12},heroTitle:{fontSize:27,fontWeight:'900',color:'#FFF8E7',textAlign:'center',letterSpacing:1},subtitle:{fontSize:14,color:'#AAB6D8',textAlign:'center',marginTop:12,marginBottom:28},primary:{backgroundColor:GOLD,borderRadius:15,paddingVertical:16,paddingHorizontal:28,minWidth:220,alignItems:'center',marginTop:12},primaryText:{color:'#17152A',fontSize:16,fontWeight:'900',letterSpacing:.6},featureRow:{flexDirection:'row',gap:18,marginTop:28},feature:{color:'#C3CBE0',fontSize:11,fontWeight:'700'},footer:{color:'#68769D',fontSize:10,marginTop:46,letterSpacing:1},sectionTitle:{fontSize:22,fontWeight:'900',color:'#FFF8E7',marginBottom:28},modeCard:{width:'100%',backgroundColor:PANEL,borderColor:'#2C3C70',borderWidth:1,borderRadius:18,padding:18,marginBottom:14,flexDirection:'row',alignItems:'center',gap:14},modeIcon:{fontSize:30},modeTitle:{color:GOLD,fontSize:15,fontWeight:'900'},modeDesc:{color:'#B5C0DE',fontSize:12,marginTop:5},chevron:{color:GOLD,fontSize:28},back:{padding:14,marginTop:12},backText:{color:'#AAB6D8',fontWeight:'800',letterSpacing:1},gameWrap:{paddingTop:12},gameMeta:{flexDirection:'row',justifyContent:'space-between',marginBottom:14},metaText:{color:GOLD,fontSize:12,fontWeight:'900'},ladder:{backgroundColor:'#0D1635',borderColor:'#283966',borderWidth:1,borderRadius:14,padding:12,marginBottom:14},ladderLabel:{color:'#8796BD',fontSize:10,fontWeight:'900',marginBottom:8,letterSpacing:1},ladderGrid:{flexDirection:'row',flexWrap:'wrap',gap:6},ladderStep:{color:'#9BA8C8',fontSize:10,backgroundColor:'#152348',padding:6,borderRadius:6,overflow:'hidden'},activeStep:{color:'#15162B',backgroundColor:GOLD,fontWeight:'900'},questionPanel:{backgroundColor:PANEL,borderRadius:18,borderWidth:1,borderColor:'#34477E',padding:22,minHeight:150,justifyContent:'center',alignItems:'center'},category:{color:GOLD,fontSize:11,fontWeight:'900',marginBottom:12,letterSpacing:1},question:{color:'#FFF9EB',fontSize:21,fontWeight:'800',textAlign:'center',lineHeight:32},answers:{marginTop:18,gap:10},answer:{minHeight:58,borderRadius:13,borderWidth:1,borderColor:'#344779',backgroundColor:'#111D43',flexDirection:'row',alignItems:'center',paddingHorizontal:15,gap:13},selectedAnswer:{borderColor:GOLD,backgroundColor:'#453A25'},correctAnswer:{borderColor:'#45D69A',backgroundColor:'#123D3A'},wrongAnswer:{borderColor:'#F16B75',backgroundColor:'#4A202F'},hidden:{opacity:.18},answerLetter:{color:GOLD,fontSize:14,fontWeight:'900',width:22},answerText:{color:'#F5F5FA',fontSize:15,fontWeight:'700',flex:1},tools:{flexDirection:'row',justifyContent:'center',gap:12,marginTop:20},tool:{width:88,height:68,backgroundColor:'#17264F',borderRadius:13,borderWidth:1,borderColor:'#42558A',alignItems:'center',justifyContent:'center'},toolUsed:{opacity:.35},toolIcon:{fontSize:22,color:GOLD,fontWeight:'900'},toolText:{color:'#DCE3F7',fontSize:10,fontWeight:'800',marginTop:3},pollBox:{marginTop:14,backgroundColor:'#101A3B',padding:14,borderRadius:13},pollLine:{color:'#CFD8EF',fontSize:11,marginTop:7},feedback:{marginTop:18,backgroundColor:'#101A3B',padding:16,borderRadius:14,alignItems:'center'},feedbackText:{color:GOLD,fontWeight:'900',fontSize:16},explanation:{color:'#B9C5E2',fontSize:12,textAlign:'center',marginTop:8,lineHeight:19},resultScore:{fontSize:58,color:GOLD,fontWeight:'900'},prize:{color:'#FFF0C5',fontWeight:'800',marginBottom:12}
});
