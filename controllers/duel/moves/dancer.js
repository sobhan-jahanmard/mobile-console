import { G, M, always } from './common.js';

export default [
  G('Specials|حرکات ویژه'),
  M('← → 1', 'Flying ring|حلقه‌ی پرنده'), M('↓ → 1', 'Rolling ring (low)|حلقه‌ی غلتان (پایین)'), M('↓ → 3', 'Fire breath|نفس آتش'),
  M('← → 2', 'Turning rush|هجوم چرخان'), M('↓ → 4', 'Carousel|چرخ‌وفلک آتش'), M('↓ ← 2', 'Sunrise|طلوع'),
  M('↓ ← 3', 'Falling sun (jumping)|خورشید افتان (در پرش)'),
  G('Strings|رشته‌ها'),
  M('1 · 2 · 4', 'Jab, cross, twirl|مشت، مشت، چرخ'), M('1 · 1 · 2', 'Three beats|سه‌ضرب'), M('2 · 1 · 2', 'Drum roll|طبل'),
  M('2 · 4 · 4', 'Fist, kick, twirl|مشت، لگد، چرخ'), M('4 · 4', 'Kick and twirl|لگد و چرخ'), M('3 · 3 · 2', 'Double kick to the sky|دو لگد تا آسمان'),
  M('← 1 · 4 · 3', 'Arc, kick, kick|کمان، لگد، لگد'), M('← 1 · 4 · 2', 'Arc to the sky|کمان تا آسمان'), M('→ 2 · 1 · 1', 'Crown and jabs|تاج و مشت'),
  M('→ 3 · 4', 'Two steps|دو گام'), M('→ 4 · 2 · 2', 'Low, high, sky|پایین، بالا، آسمان'), M('↓ 4 · 4', 'Low twirl|چرخ پایین'),
  G('Strikes|ضربه‌ها'),
  M('← 1', 'Ring arc|کمان حلقه'), M('← 2', 'Rising ring|حلقه‌ی صعودی'), M('→ 2', 'Crown (overhead)|تاج (از بالا)'), M('← 3', 'Flip kick (overhead)|لگد پشتک (از بالا)'),
  M('→ 3', 'Step kick|لگد گام'), M('→ 4', 'Shin kick (low)|لگد ساق (پایین)'), M('↓ 2', 'Uppercut|آپرکات'),
  M('↓ 4', 'Quick low kick|لگد سریع پایین'), M('← 4', 'Low sweep|جارو'),
  G('Getting up|بلند شدن'),
  M('↑ 2', 'Ring getup|برخاستن با حلقه'), M('↑ 3', 'Low getup|برخاستن از پایین'),
  ...always('Last dance|آخرین رقص', 'Round about|دور گردون'),
];
