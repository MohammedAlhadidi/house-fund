// قيم تعريف المشروع، وليست سرية. الحماية في firestore.rules
export const firebaseConfig = import.meta.env.MODE === 'test' ? { apiKey: 'demo', projectId: 'demo-fund' } : {
  apiKey: 'AIzaSyBVr01FBFMOKXqpRvjNCtzpO7zqXdaGgag', authDomain: 'house-fund-d4ca3.firebaseapp.com', projectId: 'house-fund-d4ca3',
  messagingSenderId: '1003414993266', appId: '1:1003414993266:web:c23b54c727158995d345eb',
};
export const SITE = 'https://mohammedalhadidi.github.io/house-fund/';
export const CLIENT = '1003414993266-9nosnf7sci5mhs0j7gq4760a91jmgir8.apps.googleusercontent.com';
export const FAMILY = 'خميس بن حمود الحديدي';
export const APP = 'لمّتنا';
// كود Google Apps Script الذي يرسل البريد
export const NOTIFY_URL = 'https://script.google.com/macros/s/AKfycbwG__7pNnkVYPgXYtKAKsx9LFy2dPZnsFQokSdmLqgMX9oqjDnH6JA9XiVWriwB2FWR/exec';
