import { G, M, always } from './common.js';

export default [
  G('Specials|حرکات ویژه'),
  M('↓ → 1', 'Ice ball|گوی یخ'), M('← → 3', 'Ice slide|سُر خوردن'), M('↓ → 4', 'Creeping ice|یخ خزنده'),
  M('↓ ← 1', 'Ground ice|یخ‌فشان'), M('↓ ← 3', 'Rising ice|نیزه‌ی صعودی'), M('↓ → 2', 'Ice double|همزاد یخ'),
  M('↓ ← 2', 'Icicle barrage|رگبار قندیل'), M('↓ ← 2', 'Air ice axe (jumping)|تبر یخی هوایی (در پرش)'),
  G('Strings|رشته‌ها'),
  M('1 · 1 · 4', 'Axe wheel|چرخ تبر'), M('3 · 3 · 4', 'Twice and turn|دو لگد و چرخش'), M('↓ 3 · 2', 'Ice rise|خیز یخ'), M('2 · 4', 'Fist and round kick|مشت و لگد چرخشی'),
  M('1 · 2 · 4', 'Cold trio|سه‌ضرب سرد'), M('2 · 1 · 2', 'Snow trio|سه‌ضرب برف'), M('3 · 3', 'Double kick|لگد دوگانه'),
  M('← 1 · 4 · 3', 'Axe, kick, kick|تبر، لگد، لگد'), M('← 2 · 1', 'Axe rise and chop|تبر صعودی و ضربه'),
  M('4 · 4', 'Round and heel turn (overhead)|لگد و پاشنه‌ی چرخان (از بالا)'), M('← 3 · 4', 'Both feet at the legs (low)|جفت‌پا به ساق (پایین)'),
  M('→ 2 · 4', 'Slam and kick|کوبش و لگد'), M('← 3 · 2 · 1', 'Low, high, chop|پایین، بالا، ضربه'),
  G('Strikes|ضربه‌ها'),
  M('← 1', 'Axe bash|ضربه‌ی تبر'), M('← 2', 'Rising axe|تبر صعودی'), M('→ 2', 'Twin axe slam (overhead)|کوبش دو تبر (از بالا)'),
  M('← 3', 'Shin shatter (low)|ساق‌شکن (پایین)'), M('→ 4', 'Push kick|لگد هل'), M('↓ 2', 'Uppercut|آپرکات'),
  M('↓ 4', 'Low swing kick|لگد چرخان پایین'), M('← 4', 'Chilled sweep|جاروی سرد'),
  G('Getting up|بلند شدن'),
  M('↑ 2', 'Axe getup|برخاستن با تبر'), M('↑ 3', 'Heel getup|برخاستن با پاشنه'),
  ...always('Ice mirror|آینه‌ی یخ', 'Ice slam|کوبش یخ'),
];
