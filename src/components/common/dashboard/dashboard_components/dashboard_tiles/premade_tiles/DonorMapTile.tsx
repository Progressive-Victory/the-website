import optionStyles from '../TileOptionsMenu.module.css'
import styles from './DonorMapTile.module.css'
import {
    StateGridMap,
    type StateMapReadout,
} from '@/app/state_map/StateGridMap'
import { MAP_CANVAS } from '@/app/state_map/stateShapes'
import { useUsMap } from '@/app/state_map/useUsMap'
import {
    MEMBER_COUNT_BUCKETS,
    getMemberCountBucketColor,
} from '@/components/Map/util'
import skeleton from '@/components/common/Skeleton.module.css'
import chartStyles from '@/components/common/charts/DualAxisBarLineChart.module.css'
import { DashboardTile } from '@/components/common/dashboard/Dashboard'
import type { DashboardTileSize } from '@/components/common/dashboard/dashboard.helpers'
import {
    DropdownButton,
    DropdownMenu,
    DropdownMenuCustom,
} from '@/components/common/dropdown'
import { LoadError } from '@/components/common/load_error/LoadError'
import { ToggleGroup } from '@/components/common/toggle/Toggle'
import { cn } from '@/util'
import { useState } from 'react'

const SHOW_HIDE = [
    { value: true, label: 'Show' },
    { value: false, label: 'Hide' },
]

/** The map's color key (members per state), in the chart's legend style. */
export function MemberCountLegend({ className }: { className?: string }) {
    return (
        <div
            className={cn(chartStyles.legend, className)}
            aria-label="Members per state"
        >
            {MEMBER_COUNT_BUCKETS.map((bucket) => (
                <span key={bucket.label} className={chartStyles.legendItem}>
                    <span
                        className={chartStyles.swatch}
                        style={{
                            background: getMemberCountBucketColor(bucket),
                        }}
                        aria-hidden="true"
                    />
                    {bucket.label}
                </span>
            ))}
        </div>
    )
}

/** The state map in the same card, header, options and legend style as the chart. */
export function MemberMapCard({
    fill = false,
}: {
    /** Fill the parent's height, scaling the map to fit (e.g. in a dashboard tile). */
    fill?: boolean
} = {}) {
    const [showLabels, setShowLabels] = useState(false)
    const [showGrid, setShowGrid] = useState(true)
    const [readout, setReadout] = useState<StateMapReadout | null>(null)
    const usMapQuery = useUsMap()

    const optionsMenu = (
        <DropdownMenu className={optionStyles.menu} label="Map Options">
            <DropdownMenuCustom className={optionStyles.body}>
                <div className={optionStyles.row}>
                    <span className={optionStyles.label}>State labels</span>
                    <ToggleGroup<boolean>
                        ariaLabel="State labels"
                        orientation="horizontal"
                        value={showLabels}
                        options={SHOW_HIDE}
                        onChange={setShowLabels}
                    />
                </div>
                <div className={optionStyles.row}>
                    <span className={optionStyles.label}>Grid lines</span>
                    <ToggleGroup<boolean>
                        ariaLabel="Grid lines"
                        orientation="horizontal"
                        value={showGrid}
                        options={SHOW_HIDE}
                        onChange={setShowGrid}
                    />
                </div>
            </DropdownMenuCustom>
        </DropdownMenu>
    )

    return (
        <section
            className={cn(chartStyles.chart, fill && styles.memberMapCardFill)}
            aria-label="Member map"
        >
            <div className={chartStyles.headerRow}>
                <h2 className={chartStyles.title}>Member Map</h2>
                <div className={chartStyles.headerRight}>
                    {readout && (
                        <p className={styles.mapReadout} aria-live="polite">
                            <span
                                className={cn(
                                    styles.mapReadoutLabel,
                                    readout.selected &&
                                        styles.mapReadoutSelected
                                )}
                            >
                                {readout.label}
                            </span>
                            <span className={styles.mapReadoutValue}>
                                {readout.memberCount.toLocaleString()}
                            </span>
                        </p>
                    )}
                    <div className={optionStyles.control}>
                        <DropdownButton
                            type="button"
                            label="Map Options"
                            buttonVariant="minimal"
                            menu={optionsMenu}
                        />
                    </div>
                </div>
            </div>

            <MemberCountLegend />

            {usMapQuery.data ? (
                <StateGridMap
                    shapes={usMapQuery.data.shapes}
                    canvas={usMapQuery.data.canvas}
                    className={styles.stateMap}
                    showGrid={showGrid}
                    showLabels={showLabels}
                    onReadoutChange={setReadout}
                    fit={fill}
                />
            ) : (
                <div
                    className={cn(
                        styles.mapPlaceholder,
                        !usMapQuery.isError && skeleton.bar
                    )}
                    style={
                        fill
                            ? undefined
                            : {
                                  aspectRatio: `${MAP_CANVAS.width} / ${MAP_CANVAS.height}`,
                              }
                    }
                    aria-busy={!usMapQuery.isError}
                >
                    <LoadError
                        message={
                            usMapQuery.isError
                                ? "Couldn't load the US map"
                                : null
                        }
                        onRetry={() => void usMapQuery.refetch()}
                    />
                </div>
            )}
        </section>
    )
}

/** Preset dashboard widget: the member map in a `large` (2×4) tile. */
export function DonorMapTile({
    size = 'large',
}: { size?: DashboardTileSize } = {}) {
    return (
        <DashboardTile size={size}>
            <MemberMapCard fill />
        </DashboardTile>
    )
}
