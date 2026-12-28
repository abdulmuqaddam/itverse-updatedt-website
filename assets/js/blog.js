/* Blog listing search + category filter (client-side, no server) */
(function () {
  var grid = document.getElementById('blogGrid');
  if (!grid) return;
  var search = document.getElementById('blogSearch');
  var empty = document.getElementById('blogEmpty');
  var buttons = document.querySelectorAll('.blog-filter');
  var activeCat = 'All';
  function apply() {
    var q = (search.value || '').trim().toLowerCase();
    var visible = 0;
    grid.querySelectorAll('.blog-card').forEach(function (card) {
      var okCat = activeCat === 'All' || card.getAttribute('data-category') === activeCat;
      var okQ = !q || (card.getAttribute('data-search') || '').indexOf(q) !== -1;
      var show = okCat && okQ;
      card.style.display = show ? '' : 'none';
      if (show) visible++;
    });
    if (empty) empty.hidden = visible !== 0;
  }
  buttons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      buttons.forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      activeCat = btn.getAttribute('data-filter');
      apply();
    });
  });
  search.addEventListener('input', apply);
})();
