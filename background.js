// يفتح أداة منضبط في تبويب جديد عند النقر على أيقونة الإضافة
chrome.action.onClicked.addListener(() => {
  chrome.tabs.create({ url: chrome.runtime.getURL('app.html') });
});
