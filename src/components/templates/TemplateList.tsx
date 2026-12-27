import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Select, Button, PageHeader, FilterBar, type ActiveFilter } from '../common';
import { NAME_SORT_OPTIONS, nameSortLabel, type NameSort } from '../common/sort';
import { TrainTabs } from '../train/TrainTabs';
import { TemplateCard } from './TemplateCard';
import { useTemplates } from '../../hooks/useTemplates';
import { usePersistedState } from '../../hooks/usePersistedState';
import { useScrollRestore } from '../../hooks/useScrollRestore';
import type { Template } from '../../types';
import styles from './TemplateList.module.css';


/** Stable fallback while live queries load, so memo deps don't change every render */
const NO_TEMPLATES: Template[] = [];

export function TemplateList() {
    const navigate = useNavigate();
    useScrollRestore();
    const [searchQuery, setSearchQuery] = usePersistedState('templates.search', '');
    const [sortOrder, setSortOrder] = usePersistedState<NameSort>('templates.sort', 'recent');

    const templates = useTemplates({
        search: searchQuery,
    }) ?? NO_TEMPLATES;

    const sortedTemplates = useMemo(() => {
        const list = [...templates];
        switch (sortOrder) {
            case 'name-asc':
                list.sort((a, b) => a.name.localeCompare(b.name));
                break;
            case 'name-desc':
                list.sort((a, b) => b.name.localeCompare(a.name));
                break;
            case 'recent':
            default:
                list.sort((a, b) => b.updatedAt - a.updatedAt);
                break;
        }
        return list;
    }, [templates, sortOrder]);

    const activeFilters: ActiveFilter[] = sortOrder === 'recent'
        ? []
        : [{ key: 'sort', label: nameSortLabel(sortOrder), onRemove: () => setSortOrder('recent') }];

    return (
        <div className={styles.container}>
            <PageHeader
                title="Train"
                action={<Button size="sm" onClick={() => navigate('/templates/new')}>+ New</Button>}
            />
            <TrainTabs />

            <FilterBar
                search={searchQuery}
                onSearch={setSearchQuery}
                placeholder="Search templates"
                active={activeFilters}
                onClearAll={() => setSortOrder('recent')}
                sheetTitle="Sort templates"
            >
                <Select
                    label="Sort by"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value as NameSort)}
                    options={NAME_SORT_OPTIONS}
                />
            </FilterBar>
            <div className={styles.list}>
                {sortedTemplates.map((template) => (
                    <TemplateCard key={template.id} template={template} />
                ))}
                {sortedTemplates.length === 0 && (
                    <p className={styles.empty}>
                        {searchQuery
                            ? 'No templates match your search.'
                            : 'No templates yet. Create one to get started!'}
                    </p>
                )}
            </div>
        </div>
    );
}