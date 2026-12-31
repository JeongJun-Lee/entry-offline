// 표 기반 학습 화면의 재훈련 공용 함수 (ai_learning_svm/logistic/regression/number_knn/cluster/tree.html)
(function () {
    // 'current': 현재 프로젝트의 표, 'saved': 모델에 저장된 훈련 당시 표. 한 번 고르면 유지한다
    let choice = null;

    const signature = (t) => JSON.stringify([
        (t.fields || []).map(String),
        (t.data || []).map((row) => (Array.isArray(row) ? row.map(String) : row)),
    ]);

    // 표 목록에 재훈련에 사용할 표를 반영한다
    window.resolveRetrainTable = function (list, retrainData, getMsg) {
        if (!retrainData) return list;
        const td = retrainData.tableData;
        const saved = { id: td.id, name: td.name, fields: td.fields, data: td.data };
        const idx = list.findIndex((x) => x.id === saved.id);
        if (idx < 0) {
            if (!choice) {
                choice = 'saved';
                alert(getMsg('AiLearning.retrain_table_not_found').replace('{name}', saved.name || ''));
            }
            list.unshift(saved);
            return list;
        }
        if (signature(list[idx]) === signature(saved)) return list;
        if (!choice) {
            const message = getMsg('AiLearning.retrain_table_changed').replace('{name}', list[idx].name || '');
            choice = confirm(message) ? 'current' : 'saved';
        }
        if (choice === 'saved') list[idx] = saved;
        return list;
    };

    // 저장 당시 선택한 속성(열 번호)을 열 이름 기준으로 현재 표의 열 번호로 바꾼다
    window.mapRetrainSelection = function (table, td, getMsg) {
        const missing = [];
        const toIndex = (oldIndex) => {
            if (oldIndex === undefined || oldIndex === null || isNaN(oldIndex)) return -1;
            const name = String(td.fields[oldIndex]);
            const newIndex = table.fields.map(String).indexOf(name);
            if (newIndex < 0) missing.push(name);
            return newIndex;
        };
        const select = td.select || [];
        const sel = (select[0] || []).map(toIndex).filter((i) => i >= 0);
        const predIndex = toIndex(select[1] && select[1][0] !== undefined ? Number(select[1][0]) : undefined);
        if (missing.length) {
            alert(getMsg('AiLearning.retrain_columns_missing').replace('{columns}', missing.join(', ')));
        }
        return { sel, pred: predIndex >= 0 ? predIndex : undefined };
    };
})();
